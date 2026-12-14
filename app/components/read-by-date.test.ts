import { expect, test } from 'vitest'
import { LeiningGenerator } from '../calendar-model/generator.ts'
import { LeiningInstanceId } from '../calendar-model/model-types.ts'
import { parseUrl } from '../view-model/navigation/url-parser.ts'
import { createPrintContext } from '../printing/print-context.ts'
import { practiceTarget } from '../practice/reader-practice.ts'
import { addPractice, type PracticeLog } from '../practice/practice-log.ts'
import { readByDate, weekdayChoices } from './read-by-date.ts'
import { calendarPage, calendarReading, shiftCalendar } from './mobile-calendar.ts'

const settings = { israel: false, ashkenazi: true, includeModernHolidays: false }
const generator = new LeiningGenerator(settings)
const calendar = readByDate(generator)

test('the mobile week and month share reading markers and civil dates', () => {
  const week = calendarPage(calendar, '2026-12-14', false)
  expect(week.days.map(day => day.number)).toEqual([13, 14, 15, 16, 17, 18, 19])
  expect(week.days.filter(day => day.reading).map(day => day.number)).toEqual([14, 17, 19])
  const month = calendarPage(calendar, '2026-12-14', true)
  expect(month.offset).toBe(2)
  expect(month.days.slice(12, 19)).toEqual(week.days)
  expect(month.hebrew).toBe('Kislev – Tevet 5787')
  expect(shiftCalendar('2028-01-31', 1, true)).toBe('2028-02-29')
  expect(shiftCalendar('2026-01-03', -7)).toBe('2025-12-27')
  expect(calendar.select('1800-01-01').civil).toBe('1800-01-01')
  expect(calendarPage(calendar, '2026-03-08', false).days[0].civil).toBe('2026-03-08')
})

test('mobile capsules preserve the selected service and pair it with the correct full reading', () => {
  const reading = (date: string, index = 0, region = calendar) =>
    calendarReading(region, date, region.select(date).services[index])
  const shabbat = reading('2026-12-19')
  expect(shabbat.full).toHaveLength(8)
  for (const [day, index] of [['2026-12-12', 1], ['2026-12-14', 0], ['2026-12-17', 0]] as const) {
    const result = reading(day, index)
    expect(result.full).toEqual(shabbat.full)
    expect(result.short).toHaveLength(3)
    expect(result.short[1].href).toContain(`${day}:${index ? 'mincha' : 'shacharis'},main/1-44-21/aliyah/2`)
  }
  expect(reading('2026-12-10').short).toEqual([])
  expect(reading('2026-12-20', 1).full[0].href).toContain('2026-12-20:mincha')
  expect(reading('2026-10-03', 1).fullLabel).toBe('Simchat Torah · Oct 4')
  expect(reading('2026-08-31').full).toEqual(reading('2026-09-05').full)
  const israel = readByDate(new LeiningGenerator({ ...settings, israel: true }))
  for (const region of [calendar, israel]) {
    expect(reading('2026-05-25', 0, region).full).toEqual(reading('2026-05-30', 0, region).full)
  }
})

test('exact dates use the short divisions without changing the normal weekly schedule', () => {
  const monday = calendar.today(new Date(2026, 11, 14, 22))
  expect(monday.hebrew).toEqual({ year: 5787, month: 10, day: 4 })
  expect(calendar.select(monday.hebrew)).toEqual(monday)
  expect(calendar.select('2026-12-15').services).toEqual([])
  expect(calendar.next(monday.civil).civil).toBe('2026-12-17')
  expect(calendar.next('2026-12-17').civil).toBe('2026-12-19')
  expect(() => calendar.select('2026-02-30')).toThrow()
  expect(() => calendar.select({ year: 5787, month: 10, day: 30 })).toThrow()
  expect(generator.parseId('2026-11-31:shacharis,main')).toBeNull()
  const dates = generator.aroundDate(new Date(2026, 11, 14))
  expect(dates.some(date => date.id === monday.civil)).toBe(false)
  const prior = calendar.select('2026-12-12').services[1]
  const thursday = calendar.select('2026-12-17').services[0]
  expect(prior.service).toBe(LeiningInstanceId.Mincha)
  const shabbat = calendar.select('2026-12-19').services
  expect(shabbat.map(s => s.title.en)).toEqual(['Parshat Vayigash', 'Parshat Vayechi'])
  for (const reading of [prior, monday.services[0], thursday, weekdayChoices('vayigash')]) {
    expect(reading.aliyot.map(a => [a.start.v, a.end.v])).toEqual([[18, 20], [21, 24], [25, 30]])
    const route = parseUrl(generator, reading.aliyot[1].href.slice(1))
    if (route?.view !== 'reader') throw new Error(reading.href)
    expect(route.aliyahTarget).toEqual({ runId: reading.id, aliyahIndex: 2 })
    expect(route.model.excerpt).toBe(true)
    const run = route.model.relevantRuns[0]
    expect(createPrintContext(run, 2, reading.title.en).aliyot).toHaveLength(3)
    expect(practiceTarget(run, 2, reading.title.en).hash).toBe(reading.aliyot[1].href)
  }
  const log = [monday.services[0], thursday, shabbat[0]].reduce<PracticeLog>((log, service) => {
    const run = generator.parseId(service.id)
    if (!run) throw new Error(service.id)
    const target = practiceTarget(run, 1, service.title.en)
    return addPractice(log, target, { activeSeconds: 10 }, new Date(2026, 11, 10))
  }, { entries: [] })
  expect(log.entries).toHaveLength(3)
  expect(new Set(log.entries.map(entry => entry.ref)).size).toBe(3)
})

test('festival overrides, fast services, regional splits and the cycle boundary', () => {
  const israel = readByDate(new LeiningGenerator({ ...settings, israel: true }))
  expect(calendar.select('2026-12-10').services.map(s => s.aliyot.length)).toEqual([4])
  expect(calendar.select('2026-12-20').services.map(s => s.service))
    .toEqual([LeiningInstanceId.Shacharis, LeiningInstanceId.Mincha])
  expect(calendar.select('2024-10-12').services.map(s => s.weekday)).toEqual([false, false])
  for (const region of [calendar, israel]) {
    expect(region.select('2026-05-23').services[1].title)
      .toEqual(region.select('2026-05-25').services[0].title)
  }
  expect(calendar.select('2026-05-25').services[0].title).not.toEqual(israel.select('2026-05-25').services[0].title)
  expect(calendar.select('2026-10-03').services[1].title.en).toContain('Vezot Haberacha')
  expect(israel.select('2026-10-03').services[1].title.en).toContain('Beresheet')
  expect(calendar.select('2026-08-31').services[0].aliyot.map(a => a.start))
    .toEqual(weekdayChoices('nitzavim-vayelech').aliyot.map(a => a.start))
})
