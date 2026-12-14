# Tikkun

Tikkun is a browser-first reading app for preparing Torah readings with a page-based reader, audio, highlighting, and local reader state.

## Language

**Read by Date**

Find the Torah services for a specific civil or Hebrew date in the selected region. An ordinary Shabbat has a morning reading and a separate Mincha reading.

**Monday, Thursday & Prior Shabbat Mincha**

The three short aliyot for a parsha. Prior Shabbat refers to the Shabbat before the full morning reading of that parsha. A special reading may replace any of the usual services. Use Read by Date for a specific occasion.

**Bookmark**:
A user-saved return point in the reader.
_Avoid_: Saved reading

**Last Reading**:
The recent reader location offered as a quiet resume suggestion when the app opens to the calendar default.
_Avoid_: Bookmark, saved reading

**Offline Download**:
A user-requested local copy of recording media for offline playback.
_Avoid_: Silent cache, automatic download

**Batch Offline Download**:
A user-requested set of Offline Downloads started together.
_Avoid_: Automatic sync

**Startup Splash**:
The brief branded transition shown only while the app shell hydrates and the first reader route renders.
_Avoid_: Loading screen

**Reader Runtime**:
The replaceable lexical browser composition root in `app/reader/reader-runtime.ts` that wires reader state, controllers, tools, listeners, and feature Interfaces. The application bootstrap only starts it and retains its destroy Interface.
_Avoid_: Global reader state, page component

**Reader Display Session**:
The TypeScript Module that owns one active ScrollDisplay generation and everything whose validity follows it: DOM target indexes, progress anchors, Reader Viewport tracking, presentation scheduling, Page Window composition, audio preload, and background resource prewarming. Reader Runtime supplies domain effects and consumes a narrow Interface.
_Avoid_: Reader Runtime, ScrollDisplay rendering mechanics, playback state

**Reader Shell**:
The Svelte-rendered, long-lived presentation frame around the reader. It presents the title, progress, reader-versus-optional-page visibility, Parsha Picker visibility, annotations, and stable mount targets while Reader Route coordinates those states and Reader Runtime owns reader behavior.
_Avoid_: Reader Runtime, page renderer, global reader state

**Reader Route**:
The TypeScript Module that owns the browser route lifetime: hash listening and navigation, canonical reader hashes, reader-versus-optional-page switching, visible title state, Optional Feature cancellation, and the first-use Parsha Picker lifecycle. Reader Runtime remains responsible for rendering pages, playback, highlighting, and reader tools.
_Avoid_: Framework router, Reader Shell, page renderer

**Reader Viewport**:
The compact or wide presentation mode selected from the available reader width. It describes layout capacity, not the device or packaging environment.
_Avoid_: Mobile device, desktop device, Capacitor mode

**Reading Layout**:
The reflowed reader layout that presents each pasuk as its own right-aligned RTL logical block and lets it wrap naturally at the chosen font size. Every pasuk uses the same visual block rhythm; Reading Layout does not add distinct petuchah or setumah spacing. It is the default mobile portrait layout and does not preserve physical Torah line breaks. Physical Tikkun page numbers and separators are hidden; internal pages remain only as loading and token-identity containers. Pasuk blocks do not become scroll-URL checkpoints; aliyah starts retain that role. The user can choose it from Customize Reader alongside Match Torah Lines.
_Avoid_: Approximate Torah lines, broken exact mode

**Match Torah Lines**:
The deliberate Customize Reader layout that preserves the fixed physical Torah line breaks through uniform page scaling and, when necessary, shared zooming or panning. Mobile-landscape Two Sided initially fits both complete mirrored sides, then zooms and pans them as one canvas so they cannot drift. The forehead headings and swap control remain fixed, and re-entering the layout starts from a clean fit.
_Avoid_: Per-line shrinking, Reading Layout

**One Side**:
One visible occurrence of the reading. Torah and Tikkun forms occupy the same reading surface rather than appearing beside each other. Desktop uses the existing bottom-right reader button to swap forms. Mobile uses a guarded clean tap on the noninteractive reading area; scrolling, long presses, selection, links, markers, and controls do not trigger a swap. Both interactions preserve the focal position and active audio token. Mobile interaction guidance appears concisely inside Customize Reader rather than as a first-use hint, banner, or persistent copy on the reading surface.
_Avoid_: Single column

**Two Sided**:
Two mirrored visual occurrences of one logical token sequence. Both occurrences use the same word slots, sizing, spacing, wrapping, and scroll geometry. The Tikkun side shows nekudot, taamim, and the kri; the Torah side shows the ketiv without marks, leaving an empty slot where one ketiv word is read as two kri words. Each form's title is centered over its text, and the sole swap control sits on the forehead between the titles over the pane divider. This placement applies to desktop and mobile-landscape Two Sided modes; the desktop bottom-right form button remains exclusive to One Side. The default order is Tikkun on the right and Torah on the left. A single persisted Two Sided order is shared across readings, reloads, Reading Layout, Match Torah Lines, desktop, and mobile landscape; it does not affect the active One Side form.
_Avoid_: Independent columns, loosely paired translations

**Two Sided Swap Motion**:
The responsive transition used by the forehead swap control. Base Hebrew letters and reader geometry remain stationary while nekudot and taamim crossfade between sides, titles use a short directional fade or shift, and the arrows briefly rotate. The transition uses interruptible transform and opacity changes around 180-220ms, never blocks repeated input, and becomes an immediate or minimal fade under reduced motion.
_Avoid_: Sliding the full reading surface, layout animation, blocking choreography

**Reader Mode Matrix**:
The product of two independent reader choices: One Side or Two Sided, and Reading Layout or Match Torah Lines. All four combinations are valid, and changing one axis does not silently change the other. Mobile portrait temporarily renders One Side without overwriting a stored Two Sided preference. The unavailable Two Sided choice remains visible with a rotate-phone icon and a concise Landscape indication; rotating back restores Two Sided.
_Avoid_: Four unrelated renderers, coupled side and line settings

**Shirah Row**:
A semantic poetic line whose separated spans are read across the row in RTL order. Responsive layouts may reduce the gap and wrap text within each span, but must not stack the spans vertically or change their reading order. In mobile Two Sided Reading Layout, heavier wrapping is preferred over horizontal panning so both complete mirrored sides remain visible.
_Avoid_: Stacked poetic halves, independent reading columns

**Platform Capability**:
A browser or native service that is actually available in the current runtime, such as filesystem access or a registered Capacitor plugin. It does not select responsive layout.
_Avoid_: Mobile layout, compact viewport

**Persisted State**:
The small browser-storage helper that reads and writes current-schema JSON with exact-value conflict checks and explicit storage failures. Domain Modules own validation, defaults, and user-facing error policy.
_Avoid_: Global state, domain model, silent fallback

**Support Diagnostics**:
The browser-local Module that identifies one build and retains a bounded, in-memory history of safe error categories for a user-triggered support report. It never stores error messages, stack traces, URLs, Torah or recording content, search queries, or Cue Authoring data, and never sends a report automatically.
_Avoid_: Telemetry, console transcript, crash upload

**Aliyah Navigation**:
The Svelte-rendered reader feature for identifying, selecting, and playing an aliyah. One Module owns the toolbar capsule, compact sheet, segments, and wide rail behind a small TypeScript Interface; Reader Runtime still owns routing, scrolling, playback, recording lookup, and Cue Data.
_Avoid_: Mobile aliyah logic, desktop aliyah state

**Direct Audio Capsule**:
The compact, fixed-size Aliyah Navigation split control. Its primary segment plays or pauses the current aliyah with one tap; its smaller chevron segment opens the existing aliyah chooser. Playback state replaces the primary icon in place rather than adding labels, rows, or controls: play, pause, compact loading spinner, retry arrow after failure, or muted disabled play when unavailable. Detailed status and recovery remain in the existing Floating Player, and an unavailable primary segment does not disable the chooser. Starting a newly targeted aliyah reuses the existing exact token-range, mid-line start, overlap-recording, playback-plan, and first-cue rules without inferring a new starting word.
_Avoid_: Second player, expanding control panel, status copy, whole-capsule picker, automatic playback

**Playback Timeline**:
The logical clock a reader sees while one or more physical recordings supply an aliyah.
_Avoid_: Audio duration, stitched duration

**Recording Session**:
The reader feature that owns narrator-aware recording lookup, Cue Data and token loading, playback-plan installation, and safe transitions into and out of authoring.
_Avoid_: Audio element, page renderer

**Reader Playback**:
The TypeScript Module that owns the active Audio Controller, Highlight Controller, Recording Session, and Playback Timeline lifetimes and their cross-wiring. Reader Runtime supplies page, network, preference, Cue Authoring, and presentation Adapters.
_Avoid_: Playback Timeline, Audio Controller, global playback state

**Reader Presentation**:
The animation-frame scheduler that coalesces Reader Viewport title, reader position, inline audio, and playback-state invalidations into one immutable presentation frame. Reader Runtime owns its Adapter and applies only invalidated work.
_Avoid_: Global reader state, animation loop, Reader Shell

**Reader Page Window**:
The TypeScript Module that owns one optional page-virtualization session: active display identity, retain policy, navigation holds, and near-placeholder remount and trim scheduling. Reader Display Session supplies the required callbacks while ScrollDisplay retains page rendering and mount mechanics.
_Avoid_: ScrollDisplay, Reader Presentation, playback prewarming

**Reader Settings**:
The first-use Svelte dialog that presents preferences and owns its form, focus, and browser lifetime behind a small TypeScript mount interface. Its controls apply immediately while the pane remains open; there is no separate Save or Go action. Reading Layout and Match Torah Lines switches preserve the focal logical reading position and uninterrupted playback while resetting only layout-specific zoom or pan state. Its launcher remains ready before the dialog code loads. Reader Runtime still owns the canonical preference state and cross-feature effects.
_Avoid_: Toolbar state, global settings

**Reader Controls**:
The Svelte-rendered wide reader buttons and compact overflow menu that present the same reader state and actions behind a small TypeScript mount interface.
_Avoid_: Mobile toolbar logic, desktop toolbar state

**Command Palette**:
The first-use Svelte navigation overlay that owns its query, result selection, focus, and dismissal while receiving the available actions from a narrow TypeScript mount bridge.
_Avoid_: Global search state, route controller

**Parsha Picker**:
The Svelte-rendered reading selection page for search, Torah references, upcoming readings, holidays, and aliyah choices. Calendar and routing rules are prepared by its TypeScript model.
_Avoid_: Calendar model, page renderer

**Floating Player**:
The Svelte-rendered audio control surface mounted behind one connected Interface. It owns markup, visual state, controls, focus, and pointer mechanics while Playback Timeline owns audio commands, timing, cue progress, highlighting, seeking policy, and responsive policy.
_Avoid_: Playback Timeline, audio controller

**Cue Data**:
Validated word timing and token-position data loaded from a published cue file. Published files use one current `readingId`, tokenization, and media-identity contract.
_Avoid_: Raw cue JSON

**Cue Data Resolution**:
The stable, cached result of loading Cue Data for one recording: ready, missing,
invalid, or temporarily unavailable. Invalid and unavailable results remain
inspectable until an explicit retry so reader surfaces do not create request or
error storms.
_Avoid_: Thrown cue error, repeated cue retry

**Cue Draft**:
Validated local authoring state for Cue Data that has not yet been published.
_Avoid_: Published cues, raw localStorage data

**Cue Draft Editor**:
The pure TypeScript Module that owns one Cue Draft's canonical token prefix,
selection, timing-recording state, record, undo, trim, nudge, published-source
comparison, dirty/export readiness, and semantic save-conflict state behind an
immutable snapshot. Cue Authoring supplies playback, storage, microphone, and
presentation Adapters.
_Avoid_: Cue Authoring workflow, draft storage, Cue Authoring Panel

**Cue Authoring**:
The local workflow for recording, reviewing, adjusting, and exporting Cue Data for one recording.
_Avoid_: Admin state, reader playback logic

**Cue Authoring Panel**:
The Svelte-rendered Cue Authoring surface for recording controls, draft and status presentation, progress, and the stable targets used by the Cue List and waveform. Cue Authoring owns workflow rules and sends it typed snapshots and semantic actions.
_Avoid_: Cue Authoring workflow, Cue List, waveform renderer

**Cue Export Sheet**:
The Svelte-rendered review and download surface for one prepared Cue Data export. Cue Authoring owns payload generation, object URLs, clipboard rules, and error handling.
_Avoid_: Cue Authoring Panel, Cue Data generation, published cue file

**Cue List**:
The Svelte-rendered Cue Authoring view of saved word timings. It owns refinement controls, row markup, disabled, selected, and current presentation, focus, and list following while Cue Authoring owns action rules, timing edits, playback, highlighting, and persistence.
_Avoid_: Cue Data, Cue Draft, Playback Timeline

**Cue Waveform**:
The focused TypeScript Module that owns Cue Authoring's waveform summary loading, visible time window, bars, cue and issue markers, playhead, lane seeking, retry state, and browser lifetime. Cue Authoring supplies the current session snapshot and keeps timing workflow rules.
_Avoid_: Cue Authoring workflow, Playback Timeline, audio controller

**Print Passage**:
The Torah text selected for printing: one or more aliyot, a whole parsha, or a custom range with explicit starting and ending pesukim. Surrounding text retained for orientation is outside the Print Passage.
_Avoid_: Required text, paper page range

**Surrounding Text**:
The text outside the Print Passage in the complete Torah columns containing that passage, shown faded for orientation in Match Torah Lines. The print option is labeled "Show surrounding text"; "fade" is conversational shorthand, and this option does not apply to Reading Layout.
_Avoid_: Fade as a UI label, extra selected pesukim

**Print Form**:
The presentation of the printed Torah text: Tikkun includes nekudot and taamim, while Torah omits them. One Sided printing offers either form, with Tikkun as the default; Two Sided printing pairs both forms.
_Avoid_: Line layout, printer duplex setting

**Tikkun Print Dialog**:
The print preparation view for selecting a Print Passage and its presentation, with a live preview of the prepared pages. It precedes the system print dialog, which handles printer selection, duplex printing, and the actual print job.
_Avoid_: System print dialog, printer settings

**Optional Feature**:
A route or tool that is not needed for the core reader and is loaded only when requested, such as About, Cue Analytics, or Cue Authoring.
_Avoid_: Reader Settings, Command Palette, Parsha Picker, deferred data

### Releases

**Release Version**:
The single version of Tikkun, defined by the website: every push that deploys to production successfully is a new Release Version, shown as `v2026.11-r3` for the third release of November 2026. The release number restarts at r1 each month, and failed deploys get no number. The only time a number can repeat is right after Cloudflare's Rollback button is used.
_Avoid_: Web version, app version, build number

**App Store Version**:
The version of the native iPhone app shell, numbered on its own and shown as v1.1, v1.2 and so on, changed only when native work ships that the website cannot deliver, such as push notifications or the print plugin. It never takes the Release Version form, which Apple does not allow. It is not the version people think in.
_Avoid_: App version, marketing version, Release Version

**Minimum App Store Version**:
The oldest App Store Version that a Release Version can run on. Apps at or above it receive every Release Version; older apps keep their last compatible release and see the App Store Update Prompt. It is raised only when a release truly cannot run on older apps; the first minimum is 1.1.
_Avoid_: Native target, required build

**App Store Update Prompt**:
The in-app message, shown on launch, that asks someone to update the iPhone app from its App Store page because their App Store Version is below the Minimum App Store Version or a newer one is available.
_Avoid_: Update available pill, web update prompt

**Web Update**:
A signed over-the-air update that installs a new Release Version's web code, text, recordings and cues inside an installed iPhone app, without the App Store.
_Avoid_: App update, OTA, live update, web channel

**App Store Update**:
A new App Store Version installed from Apple's App Store, needed only for native changes.
_Avoid_: App update, native update
