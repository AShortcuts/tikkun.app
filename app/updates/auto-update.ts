import { writable } from 'svelte/store'

// A release that is ready while the Reader is still opening installs behind the opening
// doors. At every other moment the update prompt offers it, and a return after a break
// offers it again.
export const UPDATE_BREAK_MS = 30 * 60_000
// How long the opening doors wait for a release that is still downloading at launch.
export const OPENING_HOLD_MS = 1500

// Left for the page an update reloads into: the aleph's unfilled share, so the new page
// continues the same opening. src/app.html reads it before the first paint, sets
// data-opening-continues on <html> and the fill in --opening-fill-empty.
const OPENING_CONTINUES_KEY = 'tikkun.opening-continues'

let readerIdle: () => boolean = () => true
let openingCoversPage = false

// Keeps the Reader's opening doors closed while an update reloads the page behind them.
export const updatingBehindOpening = writable(false)

export function setOpeningCoversPage(covers: boolean) {
  openingCoversPage = covers
}

// Playback, recording, cue editing and downloads must never be cut off by an update.
export function setReaderIdleCheck(check: () => boolean) {
  readerIdle = check
  return () => { if (readerIdle === check) readerIdle = () => true }
}

// While the opening doors still hide an idle Reader, they stay closed and the reloaded
// page continues the same opening, so the update is never seen.
export function holdOpeningForUpdate() {
  const held = openingCoversPage && readerIdle()
  if (held) updatingBehindOpening.set(true)
  return held
}

export function releaseOpening() {
  updatingBehindOpening.set(false)
}

function saveOpeningFill() {
  const fill = document.querySelector('.reader-loading-fill')
  const empty = fill ? getComputedStyle(fill).clipPath.match(/inset\(0(?:px)? 0(?:px)? ([\d.]+)%/)?.[1] : undefined
  if (empty === undefined) console.error('Could not read the opening fill; the next page starts it full')
  try {
    sessionStorage.setItem(OPENING_CONTINUES_KEY, empty ?? '0')
  } catch (error) {
    console.error('Could not save the opening for the page after the update', error)
  }
}

export function markOpeningContinues() {
  saveOpeningFill()
  // The aleph keeps filling until the new page replaces this one, so save it again on the way out.
  window.addEventListener('pagehide', saveOpeningFill, { once: true })
}

export function takeOpeningContinues() {
  try {
    const continues = sessionStorage.getItem(OPENING_CONTINUES_KEY) !== null
    sessionStorage.removeItem(OPENING_CONTINUES_KEY)
    return continues
  } catch (error) {
    console.error('Could not read the opening left by an update', error)
    return false
  }
}

// The attribute outlives the stored mark so the opening keeps its look until it ends.
export function clearOpeningContinues() {
  delete document.documentElement.dataset.openingContinues
  document.documentElement.style.removeProperty('--opening-fill-empty')
}

export function watchReturnAfterBreak(view: Window, onReturn: () => void) {
  const controller = new AbortController()
  let hiddenAt: number | null = view.document.visibilityState === 'hidden' ? Date.now() : null
  view.document.addEventListener('visibilitychange', () => {
    if (view.document.visibilityState === 'hidden') {
      hiddenAt ??= Date.now()
      return
    }
    const returnedAfterBreak = hiddenAt !== null && Date.now() - hiddenAt >= UPDATE_BREAK_MS
    hiddenAt = null
    if (returnedAfterBreak) onReturn()
  }, { signal: controller.signal })
  return () => controller.abort()
}
