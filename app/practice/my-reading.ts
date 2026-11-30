import { createPersistedJsonStore } from '../persistence/persisted-state.ts'

export const MY_READING_STORAGE_KEY = 'tikkun.my-reading'

/** The reading someone is preparing: one dated service and the aliyot they read in it. */
export interface MyReading {
  /** The dated Torah run, such as 2026-12-05:shacharis,main. */
  runId: string
  aliyot: (number | 'Maftir')[]
}

function isMyReading(value: unknown): value is MyReading {
  if (!value || typeof value !== 'object') return false
  const { runId, aliyot } = value as Partial<MyReading>
  return typeof runId === 'string' && runId.length > 0 && Array.isArray(aliyot) &&
    aliyot.every(aliyah => aliyah === 'Maftir' || (Number.isInteger(aliyah) && aliyah >= 1 && aliyah <= 8))
}

function createStore(storage: Storage | null) {
  return createPersistedJsonStore({ storage, key: MY_READING_STORAGE_KEY, validate: isMyReading })
}

export function loadMyReading(storage: Storage | null): MyReading | null {
  const result = createStore(storage).read()
  if (result.status === 'unavailable') throw result.error
  return result.status === 'ready' ? result.value : null
}

export function saveMyReading(storage: Storage | null, reading: MyReading | null) {
  const store = createStore(storage)
  const current = store.read()
  if (current.status === 'unavailable') throw current.error
  const result = reading ? store.write(reading, current.revision) : store.remove(current.revision)
  if (result.status === 'unavailable') throw result.error
}
