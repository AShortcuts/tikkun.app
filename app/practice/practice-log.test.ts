import { expect, test } from 'vitest'
import {
  addPractice,
  createPracticeRecorder,
  loadPracticeLog,
  practicedDays,
  studyTotals,
  unmarkPracticed,
  type PracticeLog,
  type PracticeTarget,
} from './practice-log.ts'

function createStorage() {
  const entries = new Map<string, string>()
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  } as unknown as Storage
}

const revii: PracticeTarget = { reading: 'Vayeishev', aliyah: 4 }
const monday = new Date(2026, 10, 23, 19, 30)
const tuesday = new Date(2026, 10, 24, 19, 30)
const empty: PracticeLog = { entries: [] }

test('an aliyah is practiced after thirty seconds of its recording, or a fifth of a short one', () => {
  const long = addPractice(empty, revii, { audioSeconds: 29, audioLength: 250 }, monday)
  expect(practicedDays(long, revii)).toEqual([])
  expect(practicedDays(addPractice(long, revii, { audioSeconds: 1 }, monday), revii)).toEqual(['2026-11-23'])

  const short = addPractice(empty, revii, { audioSeconds: 12, audioLength: 60 }, monday)
  expect(practicedDays(short, revii)).toEqual(['2026-11-23'])
})

test('reading without audio counts once enough active time has passed', () => {
  const log = addPractice(empty, revii, { activeSeconds: 119 }, monday)
  expect(practicedDays(log, revii)).toEqual([])
  expect(practicedDays(addPractice(log, revii, { activeSeconds: 1 }, monday), revii)).toEqual(['2026-11-23'])
})

test('removing a practiced mark keeps the study time and lets later practice mark it again', () => {
  const practiced = addPractice(empty, revii, { audioSeconds: 40, audioLength: 250 }, monday)
  const unmarked = unmarkPracticed(practiced, revii)
  expect(practicedDays(unmarked, revii)).toEqual([])
  expect(studyTotals(unmarked, '2026-11-22')).toEqual([{ reading: 'Vayeishev', seconds: 40 }])

  const again = addPractice(unmarked, revii, { audioSeconds: 30 }, monday)
  expect(practicedDays(again, revii)).toEqual(['2026-11-23'])
})

test('study totals add listening and reading per reading from the given day on', () => {
  let log = addPractice(empty, { reading: 'Vayishlach', aliyah: 1 }, { audioSeconds: 600 }, new Date(2026, 10, 21))
  log = addPractice(log, { reading: 'Vayishlach', aliyah: 1 }, { audioSeconds: 120 }, monday)
  log = addPractice(log, revii, { audioSeconds: 300 }, monday)
  log = addPractice(log, { reading: 'Vayeishev', aliyah: 5 }, { activeSeconds: 200 }, tuesday)
  expect(studyTotals(log, '2026-11-22')).toEqual([
    { reading: 'Vayeishev', seconds: 500 },
    { reading: 'Vayishlach', seconds: 120 },
  ])
})

test('the recorder counts listening as the position advances and ignores seeks', () => {
  const storage = createStorage()
  let clock = monday.getTime()
  const recorder = createPracticeRecorder({ storage, now: () => new Date(clock), onError: error => { throw error } })
  recorder.listening(revii, 10, 250)
  recorder.listening(revii, 10.5, 250)
  recorder.listening(revii, 90, 250)
  recorder.listening(revii, 91, 250)
  clock += 1000
  recorder.flush()
  expect(loadPracticeLog(storage).entries).toMatchObject([{ day: '2026-11-23', aliyah: 4, audioSeconds: 1.5, audioLength: 250 }])
})

test('the recorder counts time between interactions, but not idle gaps or time already heard', () => {
  const storage = createStorage()
  let clock = monday.getTime()
  const recorder = createPracticeRecorder({ storage, now: () => new Date(clock), onError: error => { throw error } })
  recorder.interaction(revii)
  clock += 20_000
  recorder.interaction(revii)
  clock += 90_000
  recorder.interaction(revii)
  clock += 10_000
  recorder.listening(revii, 5, 250)
  recorder.interaction(revii)
  recorder.flush()
  expect(loadPracticeLog(storage).entries).toMatchObject([{ activeSeconds: 20, audioSeconds: 0 }])
})
