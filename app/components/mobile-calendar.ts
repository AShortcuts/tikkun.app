import { HDate, months } from '@hebcal/hdate'
import { LeiningInstanceId } from '../calendar-model/model-types.ts'
import { fromISODateString, toISODateString } from '../calendar-model/utils.ts'
import { weekdayReading } from '../view-model/navigation/parsha-routes.ts'
import { type readByDate, weekdayChoices } from './read-by-date.ts'

export type Calendar = ReturnType<typeof readByDate>
export type CalendarDay = ReturnType<Calendar['select']>
export type CalendarSelection = { civil: string; month: boolean }
type Service = CalendarDay['services'][number]

export const serviceNames = {
  [LeiningInstanceId.Shacharis]: 'Shacharit',
  [LeiningInstanceId.Mincha]: 'Mincha',
  [LeiningInstanceId.Maariv]: 'Maariv',
  [LeiningInstanceId.Megillah]: 'Megillah',
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full' })
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
export const shortDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

export function inCalendarRange(civil: string) {
  return civil.length === 10 && civil >= '0001-01-01' && civil <= '9999-12-31'
}

function hebrewPeriod(first: HDate, last: HDate) {
  const end = `${last.getMonthName()} ${last.getFullYear()}`
  if (first.getMonth() === last.getMonth()) return end
  const year = first.getFullYear() === last.getFullYear() ? '' : ` ${first.getFullYear()}`
  return `${first.getMonthName()}${year} – ${end}`
}

export function shiftCalendar(civil: string, amount: number, month = false) {
  const date = fromISODateString(civil)
  if (month) {
    const day = date.getDate()
    date.setMonth(date.getMonth() + amount + 1, 0)
    date.setDate(Math.min(day, date.getDate()))
  } else {
    date.setDate(date.getDate() + amount)
  }
  return toISODateString(date)
}

export function calendarPage(calendar: Calendar, civil: string, month: boolean) {
  const selected = fromISODateString(civil)
  const first = new Date(+selected)
  const last = new Date(+selected)
  if (month) {
    first.setDate(1)
    last.setMonth(selected.getMonth() + 1, 0)
  } else {
    first.setDate(selected.getDate() - selected.getDay())
    last.setDate(selected.getDate() - selected.getDay() + 6)
  }
  const start = new HDate(first)
  const end = new HDate(last)
  const title = first.getMonth() === last.getMonth()
    ? monthFormat.format(first)
    : `${shortMonth.format(first)} – ${shortMonth.format(last)}`
  const days = Array.from({ length: end.abs() - start.abs() + 1 }, (_, offset) => {
    const date = start.add(offset, 'day')
    const local = date.greg()
    return {
      civil: toISODateString(local), number: local.getDate(), label: fullDate.format(local),
      reading: calendar.hasReading(date),
    }
  })
  return { title, hebrew: hebrewPeriod(start, end), offset: first.getDay(), days }
}

function nextFullReading(calendar: Calendar, civil: string, slug: string) {
  // Festivals can defer the weekly reading. Vezot Haberacha is read on Simchat Torah.
  const after = new HDate(fromISODateString(civil)).add(1, 'day')
  if (slug === 'vezot-haberacha') {
    for (const day of [22, 23]) {
      const target = new HDate(day, months.TISHREI, after.getFullYear())
      if (target.abs() < after.abs()) continue
      const date = calendar.select(toISODateString(target.greg()))
      const service = date.services.find(s => s.service === LeiningInstanceId.Shacharis &&
        s.aliyot[0]?.start.b === 5 && s.aliyot[0].start.c === 33)
      if (service) return { service, label: `Simchat Torah · ${monthDay.format(target.greg())}` }
    }
    return null
  }
  const saturday = after.onOrAfter(6)
  for (let week = 0; week < 4; week++) {
    const target = saturday.add(7 * week, 'day').greg()
    if (target.getFullYear() > 9999) break
    const service = calendar.select(toISODateString(target)).services.find(s => !s.weekday && s.slug === slug)
    if (service) return { service, label: `Shabbat morning · ${monthDay.format(target)}` }
  }
  return null
}

export function calendarReading(calendar: Calendar, civil: string, service: Service) {
  const parsha = service.slug ? weekdayReading(service.slug) : null
  const companion = service.weekday && service.slug ? nextFullReading(calendar, civil, service.slug) : null
  const full = service.weekday ? companion?.service : service
  const short = service.weekday ? service : service.slug ? weekdayChoices(service.slug) : null
  return {
    english: (parsha?.title.en ?? service.title.en).replace(/^Parshat\s+/, ''),
    hebrew: parsha?.pointedTitle ?? service.title.he,
    fullLabel: companion?.label ?? (service.slug ? 'Shabbat morning' : serviceNames[service.service]),
    full: full?.aliyot ?? [],
    short: short?.aliyot ?? [],
  }
}
