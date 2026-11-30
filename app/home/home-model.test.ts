import { expect, test } from 'vitest'
import { addPractice, type PracticeLog } from '../practice/practice-log.ts'
import { practicedAliyot, readingCalendar, readingJournal, relativeDay, type HomeReading } from './home-model.ts'

const today = new Date(2026, 10, 24)
const vayeshev: HomeReading = {
  runId: '2026-12-05:shacharis,main', hash: '#/run/2026-12-05:shacharis,main', english: 'Vayeshev', hebrew: 'וישב',
  date: new Date(2026, 11, 5), daysAway: 11, shabbat: true,
  aliyot: [4, 5, 6].map(index => ({ index, label: 'Aliyah ' + index, hash: '#/run/2026-12-05:shacharis,main', ref: 'torah:1:' + (36 + index) + ':1', recordingId: 'vayeshev-' + index })),
}

function practiceLog(): PracticeLog {
  let log: PracticeLog = { entries: [] }
  log = addPractice(log, { reading: 'וישב', aliyah: 4, ref: 'torah:1:40:1' }, { audioSeconds: 1320, audioLength: 240 }, new Date(2026, 10, 23))
  log = addPractice(log, { reading: 'וישב', aliyah: 5, ref: 'torah:1:41:1' }, { audioSeconds: 10, audioLength: 240 }, new Date(2026, 10, 24))
  log = addPractice(log, { reading: 'וישלח', aliyah: 1, ref: 'torah:1:32:4' }, { audioSeconds: 600 }, new Date(2026, 10, 24))
  return log
}

test('a reading is named by how far away its day is', () => {
  expect(relativeDay({ ...vayeshev, daysAway: 4 })).toBe('this Shabbat')
  expect(relativeDay(vayeshev)).toBe('next Shabbat')
  expect(relativeDay({ ...vayeshev, daysAway: 25 })).toBe('in 4 weeks')
  expect(relativeDay({ date: new Date(2026, 11, 6), daysAway: 12, shabbat: false })).toBe('next Sunday')
})

test('the journal tells what arrived, what was practiced and when the reading is, for your aliyot', () => {
  const journal = readingJournal(vayeshev, [4, 5], practiceLog(), [{ id: 'vayeshev-5', day: '2026-11-22' }, { id: 'vayeshev-6', day: '2026-11-22' }], today)
  expect(journal).toEqual([
    { day: '2026-11-22', kind: 'arrived', aliyot: [5] },
    { day: '2026-11-23', kind: 'practiced', aliyot: [4], minutes: 22 },
    { day: '2026-12-05', kind: 'read', aliyot: [4, 5] },
  ])
  expect(practicedAliyot(vayeshev, practiceLog())).toEqual([4])

  const calendar = readingCalendar(vayeshev, journal, today)
  expect(calendar).toHaveLength(14)
  expect(calendar.filter(day => day.practiced).map(day => day.date.getDate())).toEqual([23])
  expect(calendar.at(-1)).toMatchObject({ reading: true })
})
