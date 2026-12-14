/** @fileoverview Contains generic helper functions (not related to hebcal or leining types) */

export function toISODateString(date: Date) {
  if (!Number.isFinite(+date)) throw new RangeError('Invalid calendar date')
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
export function fromISODateString(str: string) {
  // Resolve local midnight directly. The UTC offset can change during the day.
  return new Date(`${str}T00:00:00`)
}

export function last<T>(array: ArrayLike<T>) {
  return array[array.length - 1]
}

export function findLastIndex<T>(array: T[], cb: (v: T) => boolean) {
  for (let i = array.length - 1; i >= 0; i--) if (cb(array[i])) return i
  return -1
}

export function invert<K extends string, V extends string>(
  obj: Record<K, V>
): Record<V, K> {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [v, k]))
}

export function range(first: number, last: number) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

export function arrayEquals<T>(
  a: T[],
  b: T[],
  compare: (a: T, b: T) => boolean
) {
  if (a.length !== b.length) return false
  return a.every((v, i) => compare(v, b[i]))
}

export function isArrayOf<T>(
  array: unknown[],
  check: (v: unknown) => v is T
): array is T[] {
  return Array.isArray(array) && array.every(check)
}
