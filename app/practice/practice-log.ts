import {
  createPersistedJsonStore,
  type PersistedJsonStore,
} from '../persistence/persisted-state.ts'

import { runIdentity } from '../view-model/navigation/reader-hash.ts'

export const PRACTICE_LOG_STORAGE_KEY = 'tikkun.practice-log'

/** An aliyah counts as practiced once its recording has played this long, or this share of its length. */
export const PRACTICED_AUDIO_SECONDS = 30
export const PRACTICED_AUDIO_SHARE = 0.2
/** Reading without audio counts after this much active time. Provisional: see "Ask later" in docs/roadmap.md. */
export const PRACTICED_ACTIVE_SECONDS = 120
/** Interactions further apart than this are separate sittings, and the gap between them is not study time. */
export const PRACTICE_IDLE_AFTER_MS = 60_000
/** A jump in the recording's position larger than this is a seek, not listening. */
const LISTENING_STEP_SECONDS = 5
const KEPT_DAYS = 400

export type PracticeAliyah = number | 'Maftir' | null

export interface PracticeTarget {
  /** The reading's title as the reader shows it. */
  reading: string
  /** The reading's English name. */
  english?: string
  aliyah: PracticeAliyah
  /** Where the aliyah starts, as scroll:book:chapter:verse. The same aliyah has one start however it was opened. */
  ref?: string
  hash?: string
}

export interface PracticeEntry extends PracticeTarget {
  /** Local calendar day, YYYY-MM-DD. */
  day: string
  /** Seconds of the recording heard. */
  audioSeconds: number
  /** Seconds spent reading without audio. */
  activeSeconds: number
  /** Length of the recording heard, in seconds. */
  audioLength?: number
  /** Seconds already heard or read when the practiced mark was removed by hand. */
  unmarkedAudioSeconds?: number
  unmarkedActiveSeconds?: number
}

export interface PracticeLog {
  entries: PracticeEntry[]
}

export interface PracticeAmount {
  audioSeconds?: number
  activeSeconds?: number
  audioLength?: number
}

/** One name for where an aliyah starts, whichever route or date it was opened from. */
export function aliyahRef(start: { scroll: string; b: number; c: number; v: number }, shortRunId?: string) {
  const ref = [start.scroll, start.b, start.c, start.v].join(':')
  return shortRunId ? `${shortRunId}:${ref}` : ref
}

export function localDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return date.getFullYear() + '-' + month + '-' + day
}

function isAliyah(value: unknown): value is PracticeAliyah {
  return value === null || value === 'Maftir' ||
    (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 8)
}

function isSeconds(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isPracticeEntry(value: unknown): value is PracticeEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<PracticeEntry>
  return (
    typeof entry.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.day) &&
    typeof entry.reading === 'string' && entry.reading.length > 0 &&
    isAliyah(entry.aliyah) &&
    (entry.english === undefined || typeof entry.english === 'string') &&
    (entry.ref === undefined || typeof entry.ref === 'string') &&
    (entry.hash === undefined || typeof entry.hash === 'string') &&
    isSeconds(entry.audioSeconds) && isSeconds(entry.activeSeconds) &&
    (entry.audioLength === undefined || isSeconds(entry.audioLength)) &&
    (entry.unmarkedAudioSeconds === undefined || isSeconds(entry.unmarkedAudioSeconds)) &&
    (entry.unmarkedActiveSeconds === undefined || isSeconds(entry.unmarkedActiveSeconds))
  )
}

export function isPracticeLog(value: unknown): value is PracticeLog {
  if (!value || typeof value !== 'object') return false
  const entries = (value as Partial<PracticeLog>).entries
  return Array.isArray(entries) && entries.every(isPracticeEntry)
}

const sameAliyah = (entry: PracticeTarget, target: PracticeTarget) =>
  entry.reading === target.reading && entry.aliyah === target.aliyah &&
  runIdentity(entry.hash) === runIdentity(target.hash)

/** The same aliyah under any title: by where it starts when that is known. */
const sameAliyahAnywhere = (entry: PracticeTarget, target: PracticeTarget) =>
  target.ref ? entry.ref === target.ref : sameAliyah(entry, target)

/** Adds time to the day's entry for this aliyah, and drops days older than the log keeps. */
export function addPractice(log: PracticeLog, target: PracticeTarget, amount: PracticeAmount, now: Date): PracticeLog {
  const day = localDay(now)
  const oldest = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - KEPT_DAYS))
  const kept = log.entries.filter(entry => entry.day >= oldest)
  const existing = kept.find(entry => entry.day === day && sameAliyah(entry, target))
  const updated: PracticeEntry = {
    ...(existing ?? { day, reading: target.reading, aliyah: target.aliyah, audioSeconds: 0, activeSeconds: 0 }),
    ...(target.english ? { english: target.english } : {}),
    ...(target.ref ? { ref: target.ref } : {}),
    ...(target.hash ? { hash: target.hash } : {}),
    ...(amount.audioLength ? { audioLength: amount.audioLength } : {}),
  }
  updated.audioSeconds += amount.audioSeconds ?? 0
  updated.activeSeconds += amount.activeSeconds ?? 0
  return { entries: [...kept.filter(entry => entry !== existing), updated] }
}

export function countsAsPracticed(entry: PracticeEntry) {
  const audio = entry.audioSeconds - (entry.unmarkedAudioSeconds ?? 0)
  const active = entry.activeSeconds - (entry.unmarkedActiveSeconds ?? 0)
  const audioNeeded = entry.audioLength
    ? Math.min(PRACTICED_AUDIO_SECONDS, entry.audioLength * PRACTICED_AUDIO_SHARE)
    : PRACTICED_AUDIO_SECONDS
  return audio >= audioNeeded || active >= PRACTICED_ACTIVE_SECONDS
}

/** The days on which this aliyah was practiced, oldest first. */
export function practicedDays(log: PracticeLog, target: PracticeTarget) {
  return log.entries
    .filter(entry => sameAliyahAnywhere(entry, target) && countsAsPracticed(entry))
    .map(entry => entry.day)
    .sort()
}

/** Removes the practiced mark by hand. The time stays in the study totals; later practice marks it again. */
export function unmarkPracticed(log: PracticeLog, target: PracticeTarget): PracticeLog {
  return {
    entries: log.entries.map(entry => sameAliyahAnywhere(entry, target)
      ? { ...entry, unmarkedAudioSeconds: entry.audioSeconds, unmarkedActiveSeconds: entry.activeSeconds }
      : entry),
  }
}

export interface StudyTotal {
  reading: string
  english?: string
  seconds: number
}

/** Study time per reading for the days from fromDay on, longest first. */
export function studyTotals(log: PracticeLog, fromDay: string): StudyTotal[] {
  const totals = new Map<string, StudyTotal>()
  for (const entry of log.entries) {
    if (entry.day < fromDay) continue
    const total = totals.get(entry.reading) ?? { reading: entry.reading, seconds: 0 }
    total.seconds += entry.audioSeconds + entry.activeSeconds
    if (entry.english) total.english = entry.english
    totals.set(entry.reading, total)
  }
  return [...totals.values()].sort((a, b) => b.seconds - a.seconds)
}

function createPracticeLogStore(storage: Storage | null): PersistedJsonStore<PracticeLog> {
  return createPersistedJsonStore({ storage, key: PRACTICE_LOG_STORAGE_KEY, validate: isPracticeLog })
}

export function loadPracticeLog(storage: Storage | null): PracticeLog {
  const result = createPracticeLogStore(storage).read()
  if (result.status === 'unavailable') throw result.error
  return result.status === 'ready' ? result.value : { entries: [] }
}

/**
 * Applies a change to the stored log. A log changed by another tab in between is read again once,
 * so neither tab's time is lost.
 */
export function updatePracticeLog(storage: Storage | null, change: (log: PracticeLog) => PracticeLog) {
  const store = createPracticeLogStore(storage)
  for (let attempt = 0; attempt < 2; attempt++) {
    const current = store.read()
    if (current.status === 'unavailable') throw current.error
    const log = current.status === 'ready' ? current.value : { entries: [] }
    const result = store.write(change(log), current.revision)
    if (result.status === 'unavailable') throw result.error
    if (result.status === 'written') return
  }
  throw new Error('The practice log kept changing in another tab')
}

export interface PracticeRecorder {
  /** The recording's position while it plays. Time counts when the position moves forward as listening does. */
  listening(target: PracticeTarget, position: number, audioLength: number): void
  /** An interaction with the reading while no recording plays. */
  interaction(target: PracticeTarget): void
  /** Writes what has been gathered since the last write. */
  flush(): void
}

/**
 * Gathers practice time in memory and writes it every so often, so the reader never waits on storage
 * while someone listens or scrolls.
 */
export function createPracticeRecorder({ storage, now = () => new Date(), writeEveryMs = 20_000, onError }: {
  storage: Storage | null
  now?: () => Date
  writeEveryMs?: number
  onError(error: unknown): void
}): PracticeRecorder {
  let pending: { target: PracticeTarget; amount: PracticeAmount; at: Date }[] = []
  let lastWrite = now().getTime()
  let heard: { target: PracticeTarget; position: number; at: number } | null = null
  let touched: { target: PracticeTarget; at: number } | null = null

  function flush() {
    if (!pending.length) return
    const gathered = pending
    pending = []
    lastWrite = now().getTime()
    try {
      updatePracticeLog(storage, log => gathered.reduce((next, item) => addPractice(next, item.target, item.amount, item.at), log))
    } catch (error) {
      onError(error)
    }
  }

  function gather(target: PracticeTarget, amount: PracticeAmount) {
    const at = now()
    pending.push({ target, amount, at })
    if (at.getTime() - lastWrite >= writeEveryMs) flush()
  }

  return {
    listening(target, position, audioLength) {
      const at = now().getTime()
      const step = heard && sameAliyah(heard.target, target) ? position - heard.position : 0
      heard = { target, position, at }
      if (step > 0 && step <= LISTENING_STEP_SECONDS) gather(target, { audioSeconds: step, audioLength })
    },
    interaction(target) {
      const at = now().getTime()
      const sinceLast = touched && sameAliyah(touched.target, target) ? at - touched.at : 0
      touched = { target, at }
      // Listening already counts this time.
      if (heard && at - heard.at < LISTENING_STEP_SECONDS * 1000) return
      if (sinceLast > 0 && sinceLast <= PRACTICE_IDLE_AFTER_MS) gather(target, { activeSeconds: sinceLast / 1000 })
    },
    flush,
  }
}
