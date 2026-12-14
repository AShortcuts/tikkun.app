import { HDate } from '@hebcal/hdate'
import type { LeiningGenerator } from '../calendar-model/generator.ts'
import { aliyahLabel, capsuleLabel } from '../calendar-model/aliyah-label.ts'
import { readingTitle, type ReadingInstance } from '../calendar-model/model-types.ts'
import { fromISODateString, toISODateString } from '../calendar-model/utils.ts'
import { weekdayExplanation, weekdayLabel } from '../calendar-model/weekday.ts'
import { generateAliyahUrl, generateUrl } from '../view-model/navigation/url-parser.ts'
import { canonicalizeParshaSlug, weekdayReading } from '../view-model/navigation/parsha-routes.ts'
import { getAliyahNavigationEntriesForRun } from '../reading/aliyah-navigation/model.ts'

type HebrewDay = { year: number; month: number; day: number }

function selectedDay(value: string | HebrewDay) {
  if (typeof value === 'string') {
    const date = fromISODateString(value)
    if (!/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(+date) ||
        toISODateString(date) !== value || date.getFullYear() < 1)
      throw new RangeError('Choose a valid calendar date.')
    return new HDate(date)
  }
  const { year, month, day } = value
  if (![year, month, day].every(Number.isInteger) || year < 3761 || year > 13760 ||
      month < 1 || month > 13 || day < 1 || day > 30)
    throw new RangeError('Choose a valid Hebrew date.')
  const date = new HDate(day, month, year)
  if (date.getDate() !== day || date.getMonth() !== month || date.getFullYear() !== year ||
      date.greg().getFullYear() < 1 || date.greg().getFullYear() > 9999)
    throw new RangeError('Choose a valid Hebrew date.')
  return date
}

function readingChoice(reading: ReadingInstance) {
  const main = reading.runs.find(run => run.scroll === 'torah')
  if (!main) return []
  const aliyot = getAliyahNavigationEntriesForRun(main).map(({ run, aliyah }) => ({
    capsule: capsuleLabel(aliyah.index, run),
    label: aliyahLabel(aliyah.index, run, 'en'),
    hebrewLabel: aliyahLabel(aliyah.index, run),
    start: aliyah.start, end: aliyah.end,
    href: generateAliyahUrl(run, aliyah.index),
  }))
  return [{
    id: main.id, service: reading.id, title: readingTitle(reading),
    slug: reading.isParsha || reading.weekday
      ? canonicalizeParshaSlug(readingTitle(reading).en.replace(/^Parshat\s+/i, ''))
      : null,
    weekday: Boolean(reading.weekday), href: generateUrl(main), aliyot,
  }]
}

export function weekdayChoices(slug: string) {
  const reading = weekdayReading(slug)
  if (!reading) throw new RangeError(`Unknown parsha: ${slug}`)
  return { label: weekdayLabel, explanation: weekdayExplanation, ...readingChoice(reading)[0] }
}

/** Exact lookup always includes short readings, independent of the Upcoming preference. */
export function readByDate(generator: LeiningGenerator) {
  function on(date: HDate) {
    const services = generator.createLeiningDate(date, true)?.leinings.flatMap(readingChoice) ?? []
    return {
      civil: toISODateString(date.greg()),
      hebrew: { year: date.getFullYear(), month: date.getMonth(), day: date.getDate() },
      hebrewLabel: date.toString(), services,
    }
  }

  function next(date: HDate) {
    for (let offset = 1; offset <= 7; offset++) {
      const result = on(date.add(offset, 'day'))
      if (result.services.length) return result
    }
    throw new Error(`No upcoming Torah reading after ${date}`)
  }

  return {
    hasReading: (date: HDate) => Boolean(generator.createLeiningDate(date, true)?.leinings
      .some(service => service.runs.some(run => run.scroll === 'torah'))),
    today: (now = new Date()) => on(new HDate(now)),
    select: (value: string | HebrewDay) => on(selectedDay(value)),
    next: (after: string | HebrewDay) => next(selectedDay(after)),
  }
}
