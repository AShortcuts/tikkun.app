import { expect, test } from 'vitest'
import { noteRecordings } from './recording-arrivals.ts'

test('the first build is the starting point, and later recordings arrive on the day they are first seen', () => {
  const first = noteRecordings(null, ['vayishlach-1', 'vayishlach-2'], '2026-11-20')
  expect(first.arrivals).toEqual([])

  const same = noteRecordings(first, ['vayishlach-1', 'vayishlach-2'], '2026-11-21')
  expect(same).toBe(first)

  const later = noteRecordings(first, ['vayishlach-1', 'vayishlach-2', 'vayeshev-5'], '2026-11-22')
  expect(later.arrivals).toEqual([{ id: 'vayeshev-5', day: '2026-11-22' }])
  expect(noteRecordings(later, ['vayeshev-5'], '2026-11-23')).toBe(later)
})
