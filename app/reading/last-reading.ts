import type { LeiningRun } from '../calendar-model/model-types.ts'
import { publishNativePractice } from '../platform/native-practice.ts'
import type { RefWithScroll } from '../ref.ts'
import { isReaderHash, runIdentity } from '../view-model/navigation/reader-hash.ts'
import { containsRef } from '../calendar-model/ref-utils.ts'
import { generateAliyahUrl, generateUrl } from '../view-model/navigation/url-parser.ts'
import { semanticParshaUrlForLeining } from '../view-model/navigation/parsha-routes.ts'
import {
  createPersistedJsonStore,
  isPlausiblePersistedTimestamp,
  requirePersistedJsonMutation,
  type PersistedJsonRevision,
} from '../persistence/persisted-state.ts'

export const LAST_READING_STORAGE_KEY = 'tikkun.last-reading'
/** How long the reader offers to resume the last reading. */
export const LAST_READING_MAX_AGE_MS = 48 * 60 * 60 * 1000
/** How long the last reading stays saved, so Continue can still show it. */
export const LAST_READING_KEPT_MS = 30 * 24 * 60 * 60 * 1000

/** Where the recording stood, in seconds, when the reading was last saved. */
export interface LastReadingAudio {
  id: string
  time: number
  length: number
  /** The word being read, so resuming can return to it. */
  tokenKey?: string
}

export interface LastReading {
  hash: string
  parshaName: string
  aliyahLabel?: string
  audio?: LastReadingAudio
  savedAt: number
}

export type LastReadingInput = Omit<LastReading, 'savedAt'>

/** Two positions name the same place when their link or their parsha and aliyah match. */
export function isSameReadingPlace(saved: LastReadingInput, current: LastReadingInput | null) {
  if (!current) return false
  if (runIdentity(saved.hash) !== runIdentity(current.hash)) return false
  return saved.hash === current.hash || (
    saved.parshaName === current.parshaName &&
    (saved.aliyahLabel ?? '') === (current.aliyahLabel ?? '')
  )
}

export function createLastReadingHash(run: LeiningRun, initialRef?: RefWithScroll) {
  if (run.leining.weekday && initialRef) {
    const aliyah = run.aliyot.find(entry => containsRef(entry, initialRef))
    return aliyah?.index ? generateAliyahUrl(run, aliyah.index, initialRef) : generateUrl(run)
  }
  if (run.scroll === 'esther') {
    return semanticParshaUrlForLeining(run.leining, initialRef) ?? generateUrl(run, initialRef)
  }
  return generateUrl(run, initialRef)
}

function isValidAudio(value: unknown): value is LastReadingAudio {
  if (!value || typeof value !== 'object') return false
  const { id, time, length, tokenKey } = value as Partial<LastReadingAudio>
  return typeof id === 'string' && id.length > 0 && (tokenKey === undefined || typeof tokenKey === 'string') &&
    typeof time === 'number' && Number.isFinite(time) && time >= 0 &&
    typeof length === 'number' && Number.isFinite(length) && length > 0
}

function isValidLastReading(value: unknown, now: number): value is LastReading {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<LastReading>
  return (
    typeof candidate.hash === 'string' &&
    isReaderHash(candidate.hash) &&
    typeof candidate.parshaName === 'string' &&
    candidate.parshaName.trim().length > 0 &&
    (candidate.aliyahLabel === undefined ||
      typeof candidate.aliyahLabel === 'string') &&
    (candidate.audio === undefined || isValidAudio(candidate.audio)) &&
    isPlausiblePersistedTimestamp(candidate.savedAt, { now })
  )
}

function createLastReadingStore(
  storage: Storage | null,
  now: number,
  validateHash: (hash: string) => boolean = isReaderHash
) {
  return createPersistedJsonStore({
    storage,
    key: LAST_READING_STORAGE_KEY,
    validate: (value): value is LastReading =>
      isValidLastReading(value, now) && validateHash(value.hash),
  })
}

export function saveLastReading(
  storage: Storage | null,
  input: LastReadingInput,
  savedAt = Date.now()
) {
  if (!isReaderHash(input.hash)) return
  const parshaName = input.parshaName.trim()
  if (!parshaName) return

  const payload: LastReading = {
    hash: input.hash,
    parshaName,
    aliyahLabel: input.aliyahLabel?.trim() || undefined,
    ...(input.audio && isValidAudio(input.audio) ? { audio: input.audio } : {}),
    savedAt,
  }
  try {
    const store = createLastReadingStore(storage, savedAt)
    const current = store.read()
    if (current.status === 'unavailable') throw current.error
    requirePersistedJsonMutation(store.write(payload, current.revision))
    // The Home Screen widget shows the reading, without the recording's position.
    publishNativePractice({ reading: { ...payload, audio: undefined } })
  } catch (error) {
    throw new LastReadingStorageError(error)
  }
}

/** The last reading recent enough for the reader to offer resuming it. */
export function loadEligibleLastReading(
  storage: Storage | null,
  now = Date.now(),
  validateHash: (hash: string) => boolean = isReaderHash
): LastReading | null {
  const lastReading = loadLastReading(storage, now, validateHash)
  return lastReading && now - lastReading.savedAt <= LAST_READING_MAX_AGE_MS ? lastReading : null
}

/** The last reading for as long as it stays saved. */
export function loadLastReading(
  storage: Storage | null,
  now = Date.now(),
  validateHash: (hash: string) => boolean = isReaderHash
): LastReading | null {
  const store = createLastReadingStore(storage, now, validateHash)
  const result = store.read()
  if (result.status === 'unavailable') {
    console.error('Failed to read the last-reading checkpoint', result.error)
    return null
  }
  if (result.status === 'invalid') {
    if (result.reason === 'invalid-json') {
      console.error('Failed to parse the last-reading checkpoint', result.error)
    } else {
      console.error('Invalid last-reading checkpoint')
    }
    return null
  }
  if (result.status === 'missing') return null

  if (now - result.value.savedAt > LAST_READING_KEPT_MS) {
    discardExpiredLastReading(store, result.revision)
    return null
  }

  return result.value
}

function discardExpiredLastReading(
  store: ReturnType<typeof createLastReadingStore>,
  revision: PersistedJsonRevision
) {
  try {
    const removed = store.remove(revision)
    if (removed.status === 'unavailable') throw removed.error
  } catch (error) {
    console.error('Failed to remove an expired last-reading checkpoint', error)
  }
}

export class LastReadingStorageError extends Error {
  readonly cause: unknown

  constructor(cause?: unknown) {
    super('Failed to save the last-reading checkpoint')
    this.name = 'LastReadingStorageError'
    this.cause = cause
  }
}
