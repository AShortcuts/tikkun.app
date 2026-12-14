import type { LeiningRun } from '../calendar-model/model-types.ts'
import { englishLeiningTitle } from '../calendar-model/english-leining-title.ts'
import type { MountScope } from '../lifecycle/mount.ts'
import { createLastReadingHash } from '../reading/last-reading.ts'
import type { ReaderPlayback } from '../reading/reader-playback.ts'
import { aliyahRef, createPracticeRecorder, type PracticeAliyah, type PracticeTarget } from './practice-log.ts'

export interface ReaderPracticeOptions {
  document: Document
  storage: Storage | null
  playback: Pick<ReaderPlayback, 'snapshot' | 'subscribe'>
  /** False while recording or authoring cues, when time in the reader is work on the recordings. */
  enabled(): boolean
  resolveRun(runId: string): LeiningRun | null | undefined
  titleForRun(run: LeiningRun): string
  /** The aliyah at the reading line, or null when no reading is in front. */
  currentPlace(): { run: LeiningRun; aliyahIndex: PracticeAliyah } | null
}

const SAMPLE_EVERY_MS = 1000

export function practiceTarget(run: LeiningRun, aliyahIndex: PracticeAliyah, title: string): PracticeTarget {
  const aliyah = run.aliyot.find(candidate => (candidate.index ?? null) === aliyahIndex) ?? (run.aliyot.length === 1 ? run.aliyot[0] : undefined)
  const start = aliyah?.start
  const hash = createLastReadingHash(run, start)
  return {
    reading: title,
    english: englishLeiningTitle(run.leining).replace(/^Parshat\s+/i, ''),
    aliyah: aliyahIndex,
    ...(start ? { ref: aliyahRef(start, run.leining.weekday ? run.id : undefined) } : {}),
    ...(hash && hash !== '#/next' ? { hash } : {}),
  }
}

/**
 * Keeps the practice log while the reader is open: listening while a recording plays, and reading
 * while someone scrolls, taps or types with no recording playing.
 */
export function trackReaderPractice(scope: MountScope, options: ReaderPracticeOptions) {
  const { document, playback } = options
  const view = document.defaultView
  if (!view) return
  const recorder = createPracticeRecorder({
    storage: options.storage,
    onError: error => console.error('Could not save practice time', error),
  })
  let heard: { sessionRevision: number; target: PracticeTarget | null } | null = null
  let sampling: number | null = null
  let lastInteraction = 0

  function sample() {
    const snapshot = playback.snapshot()
    if (!snapshot.playing || !snapshot.session || !options.enabled()) return
    if (heard?.sessionRevision !== snapshot.sessionRevision) {
      const run = options.resolveRun(snapshot.session.runId)
      heard = {
        sessionRevision: snapshot.sessionRevision,
        target: run ? practiceTarget(run, snapshot.session.aliyahIndex, options.titleForRun(run)) : null,
      }
    }
    if (heard.target) recorder.listening(heard.target, snapshot.currentTime, snapshot.duration)
  }

  function syncSampling() {
    const playing = playback.snapshot().playing
    if (playing && sampling === null) {
      sample()
      sampling = view!.setInterval(sample, SAMPLE_EVERY_MS)
    } else if (!playing && sampling !== null) {
      view!.clearInterval(sampling)
      sampling = null
      recorder.flush()
    }
  }

  function interact() {
    const now = Date.now()
    if (now - lastInteraction < SAMPLE_EVERY_MS || document.visibilityState !== 'visible' || !options.enabled()) return
    lastInteraction = now
    const place = options.currentPlace()
    if (place) recorder.interaction(practiceTarget(place.run, place.aliyahIndex, options.titleForRun(place.run)))
  }

  scope.own(playback.subscribe(change => {
    if (change.type === 'reader-chrome' || change.type === 'session-loaded') syncSampling()
  }))
  for (const type of ['scroll', 'pointerdown', 'keydown']) {
    document.addEventListener(type, interact, { capture: true, passive: true, signal: scope.signal })
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') recorder.flush()
  }, { signal: scope.signal })
  view.addEventListener('pagehide', () => recorder.flush(), { signal: scope.signal })
  scope.own(() => {
    if (sampling !== null) view.clearInterval(sampling)
    recorder.flush()
  })
}
