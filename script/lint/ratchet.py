#!/usr/bin/env python3
"""Lint ratchet for script/check.

Runs every linter that has a config file in this project and compares the findings with
.lint-baseline.json. An error-severity finding the baseline does not cover fails the gate.
A new warning is printed as a review signal and does not fail it. A project without a
baseline file starts from zero, so every error fails.

    script/lint/ratchet.py               check against the baseline
    script/lint/ratchet.py --update      rewrite the baseline when no error rule's total rises
    script/lint/ratchet.py --accept-new  rewrite it even when a total rises (needs the user's approval)
"""
import collections
import glob
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASELINE_PATH = os.path.join(ROOT, ".lint-baseline.json")
TOOL_TIMEOUT_SECONDS = 90
SETUP_PROBLEM = 2
LINES_SHOWN_PER_FINDING = 5
# ruff has no severities. Size and complexity are review signals, like the warnings of the other linters.
RUFF_SIGNAL_RULES = {"C901", "PLR0915"}
ESLINT_SUFFIXES = (".js", ".mjs", ".cjs", ".jsx", ".ts", ".mts", ".cts", ".tsx", ".svelte", ".vue")

Finding = collections.namedtuple("Finding", "rule path line is_error")


def setup_problem(message):
    print(f"ratchet: {message}")
    sys.exit(SETUP_PROBLEM)


def find_tool(name, install_hint, local_folders=()):
    """Prefers the copy pinned inside the project, then the one on PATH."""
    local_path = os.pathsep.join(os.path.join(ROOT, folder) for folder in local_folders)
    found = (shutil.which(name, path=local_path) if local_path else None) or shutil.which(name)
    if not found:
        setup_problem(f"{name} has a config file here but is not installed. Install it with: {install_hint}")
    return found


def node_bin_folders():
    """The project's own node_modules, then those of a package one folder down such as frontend/."""
    return ["node_modules/.bin"] + sorted(glob.glob(os.path.join(ROOT, "*", "node_modules", ".bin")))


def json_report(args):
    name = os.path.basename(args[0])
    try:
        result = subprocess.run(args, cwd=ROOT, capture_output=True, text=True, timeout=TOOL_TIMEOUT_SECONDS)
    except subprocess.TimeoutExpired:
        setup_problem(f"{name} ran longer than {TOOL_TIMEOUT_SECONDS} seconds and was stopped. "
                      "Add build, dependency and data folders to its ignore list.")
    starts = [index for index in (result.stdout.find("{"), result.stdout.find("[")) if index >= 0]
    try:
        return json.loads(result.stdout[min(starts):])
    except ValueError:
        setup_problem(f"{name} did not print a JSON report.\n{result.stderr[-2000:]}")


def relative(path):
    return os.path.relpath(os.path.join(ROOT, path), ROOT)


def unignored_files(suffixes):
    """Files git tracks or would track. ESLint and SwiftLint do not read .gitignore, and handing them this
    list keeps them out of build output and dependency folders."""
    listing = subprocess.run(["git", "-C", ROOT, "ls-files", "-co", "--exclude-standard", "-z"],
                             capture_output=True, text=True)
    if listing.returncode != 0:
        setup_problem("this project is not a git repository. Run guardrails init here.")
    return [path for path in listing.stdout.split("\0")
            if path.endswith(suffixes) and os.path.isfile(os.path.join(ROOT, path))]


def biome_findings():
    biome = find_tool("biome", "npm install --save-dev --save-exact @biomejs/biome "
                      "(or brew install biome without a package.json)", node_bin_folders())
    report = json_report([biome, "lint", "--reporter=json", "--max-diagnostics=none", "."])
    for diagnostic in report["diagnostics"]:
        if diagnostic["severity"] == "information":
            continue
        rule = diagnostic["category"]
        if rule == "plugin":  # the project's own rules put their name before the first colon
            rule = "plugin/" + diagnostic["message"].split(":")[0]
        location = diagnostic["location"]
        line = (location.get("start") or {}).get("line", 0)
        yield Finding(f"biome:{rule}", relative(location["path"]), line, diagnostic["severity"] != "warning")


def eslint_findings():
    eslint = find_tool("eslint", "npm install --save-dev eslint eslint-plugin-svelte typescript-eslint",
                       node_bin_folders())
    files = unignored_files(ESLINT_SUFFIXES)
    if not files:
        return
    for entry in json_report([eslint, "--format", "json", "--no-warn-ignored", *files]):
        for message in entry["messages"]:
            rule = message["ruleId"] or ("parse-error" if message.get("fatal") else "unused-directive")
            yield Finding(f"eslint:{rule}", relative(entry["filePath"]), message.get("line", 0), message["severity"] == 2)


def swiftlint_findings():
    swiftlint = find_tool("swiftlint", "brew install swiftlint")
    files = unignored_files((".swift",))
    if not files:
        return
    for item in json_report([swiftlint, "lint", "--quiet", "--force-exclude", "--reporter", "json", "--", *files]):
        yield Finding(f"swiftlint:{item['rule_id']}", relative(item["file"]), item.get("line") or 0,
                      item["severity"] == "Error")


def ruff_findings():
    ruff = find_tool("ruff", "uv add --dev ruff (or brew install ruff without a pyproject.toml)", [".venv/bin"])
    for item in json_report([ruff, "check", "--no-cache", "--output-format", "json", "--exit-zero", "."]):
        rule = item["code"] or "syntax-error"
        line = (item.get("location") or {}).get("row", 0)
        yield Finding(f"ruff:{rule}", relative(item["filename"]), line, rule not in RUFF_SIGNAL_RULES)


LINTERS = (
    ("biome.json", biome_findings),
    ("eslint.config.js", eslint_findings),
    (".swiftlint.yml", swiftlint_findings),
    ("ruff.toml", ruff_findings),
)


def collect():
    findings = []
    for config_name, linter in LINTERS:
        if os.path.isfile(os.path.join(ROOT, config_name)):
            findings.extend(linter())
    if not findings and not any(os.path.isfile(os.path.join(ROOT, name)) for name, _ in LINTERS):
        setup_problem("no linter config found. Run guardrails init in this project.")
    return findings


def count_by_rule_and_path(findings):
    counts = collections.defaultdict(dict)
    for finding in findings:
        counts[finding.rule][finding.path] = counts[finding.rule].get(finding.path, 0) + 1
    return counts


def rule_totals(counts):
    return {rule: sum(paths.values()) for rule, paths in counts.items()}


def load_baseline():
    if not os.path.isfile(BASELINE_PATH):
        return {}
    with open(BASELINE_PATH, encoding="utf-8") as handle:
        return json.load(handle)


def new_findings(findings, counts, baseline):
    """Returns (failures, signals). Each entry is (rule, path, extra_count, lines)."""
    error_rules = {finding.rule for finding in findings if finding.is_error}
    failures, signals = [], []
    for rule in sorted(counts):
        for path in sorted(counts[rule]):
            extra = counts[rule][path] - baseline.get(rule, {}).get(path, 0)
            if extra <= 0:
                continue
            lines = sorted(finding.line for finding in findings if finding.rule == rule and finding.path == path)
            (failures if rule in error_rules else signals).append((rule, path, extra, lines))
    return failures, signals


def print_entries(title, entries):
    print(title)
    for rule, path, extra, lines in entries:
        shown = ", ".join(str(line) for line in lines[:LINES_SHOWN_PER_FINDING])
        more = ", ..." if len(lines) > LINES_SHOWN_PER_FINDING else ""
        print(f"  {rule}  {path}  +{extra}  (lines {shown}{more})")


def check(findings, counts, baseline):
    failures, signals = new_findings(findings, counts, baseline)
    if signals:
        print_entries("Review signals. These do not fail the gate. Mention them in the final reply, "
                      "then record them with script/lint/ratchet.py --update:", signals)
    if failures:
        print_entries("New findings. Fix them, or ask the user before changing the baseline:", failures)
        return 1
    current_total = sum(rule_totals(counts).values())
    baseline_total = sum(rule_totals(baseline).values())
    print(f"ratchet: passed, {current_total} findings, baseline {baseline_total}.")
    if current_total < baseline_total:
        print("ratchet: the baseline can shrink. Run script/lint/ratchet.py --update.")
    return 0


def update(findings, counts, baseline, accept_new):
    error_rules = {finding.rule for finding in findings if finding.is_error}
    current, previous = rule_totals(counts), rule_totals(baseline)
    risen = sorted(rule for rule in error_rules if current[rule] > previous.get(rule, 0))
    if risen and not accept_new:
        print("ratchet: the baseline was left unchanged because these totals would rise:")
        for rule in risen:
            print(f"  {rule}  {previous.get(rule, 0)} -> {current[rule]}")
        print("Fix the new findings, or ask the user to approve and rerun with --accept-new.")
        return 1
    ordered = {rule: dict(sorted(counts[rule].items())) for rule in sorted(counts)}
    with open(BASELINE_PATH, "w", encoding="utf-8") as handle:
        json.dump(ordered, handle, indent=1, ensure_ascii=False)
        handle.write("\n")
    print(f"ratchet: baseline written, {sum(current.values())} findings in {len(current)} rules.")
    return 0


def main():
    arguments = set(sys.argv[1:])
    unknown = arguments - {"--update", "--accept-new"}
    if unknown:
        setup_problem(f"unknown argument {sorted(unknown)[0]}. Use --update or --accept-new.")
    findings = collect()
    counts = count_by_rule_and_path(findings)
    baseline = load_baseline()
    if arguments:
        return update(findings, counts, baseline, accept_new="--accept-new" in arguments)
    return check(findings, counts, baseline)


sys.exit(main())
