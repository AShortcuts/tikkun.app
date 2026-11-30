import { spawn } from 'node:child_process'
import process from 'node:process'

// Type checks, lint and Node tests do not depend on each other, so run them at
// the same time instead of one after another.
const scripts = ['typecheck', 'lint', 'test:node']

function runScript(script) {
  return new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', script], { stdio: 'inherit' })
    child.once('error', reject)
    child.once('exit', (code, signal) => resolve({ script, ok: code === 0, reason: signal ?? code }))
  })
}

const results = await Promise.all(scripts.map(runScript))
const failed = results.filter((result) => !result.ok)
for (const result of failed) console.error(`npm run ${result.script} failed (${result.reason})`)
process.exit(failed.length ? 1 : 0)
