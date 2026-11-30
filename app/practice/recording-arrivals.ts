import { createPersistedJsonStore } from '../persistence/persisted-state.ts'

export const RECORDING_ARRIVALS_STORAGE_KEY = 'tikkun.recording-arrivals'
const KEPT_ARRIVALS = 200

export interface RecordingArrival {
  id: string
  /** The local day this device first had the recording, YYYY-MM-DD. */
  day: string
}

export interface RecordingArrivals {
  /** Every recording this device has had. */
  known: string[]
  /** Recordings that came with a later web update, newest last. */
  arrivals: RecordingArrival[]
}

function isRecordingArrivals(value: unknown): value is RecordingArrivals {
  if (!value || typeof value !== 'object') return false
  const { known, arrivals } = value as Partial<RecordingArrivals>
  return Array.isArray(known) && known.every(id => typeof id === 'string') &&
    Array.isArray(arrivals) && arrivals.every(arrival => arrival && typeof arrival === 'object' &&
      typeof arrival.id === 'string' && typeof arrival.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(arrival.day))
}

/**
 * Compares the recordings this build has with the ones the device already knew. The first build a
 * device sees is its starting point, so only recordings from later web updates count as arrivals.
 */
export function noteRecordings(previous: RecordingArrivals | null, ids: readonly string[], day: string): RecordingArrivals {
  if (!previous) return { known: [...ids], arrivals: [] }
  const known = new Set(previous.known)
  const arrived = ids.filter(id => !known.has(id))
  if (!arrived.length) return previous
  return {
    known: [...previous.known, ...arrived],
    arrivals: [...previous.arrivals, ...arrived.map(id => ({ id, day }))].slice(-KEPT_ARRIVALS),
  }
}

function createStore(storage: Storage | null) {
  return createPersistedJsonStore({ storage, key: RECORDING_ARRIVALS_STORAGE_KEY, validate: isRecordingArrivals })
}

export function loadRecordingArrivals(storage: Storage | null): RecordingArrival[] {
  const result = createStore(storage).read()
  if (result.status === 'unavailable') throw result.error
  return result.status === 'ready' ? result.value.arrivals : []
}

/** Records which recordings are new to this device as of today. */
export function syncRecordingArrivals(storage: Storage | null, ids: readonly string[], day: string) {
  const store = createStore(storage)
  const current = store.read()
  if (current.status === 'unavailable') throw current.error
  const previous = current.status === 'ready' ? current.value : null
  const next = noteRecordings(previous, ids, day)
  if (next === previous) return
  const result = store.write(next, current.revision)
  if (result.status === 'unavailable') throw result.error
}
