import { findRecordingForRun } from '../audio/recording-lookup.ts'
import type { AudioRecording } from '../audio/types.ts'
import { aliyahLabel } from '../calendar-model/aliyah-label.ts'
import { LeiningRunType, type LeiningInstance } from '../calendar-model/model-types.ts'
import { englishLeiningTitle } from '../calendar-model/english-leining-title.ts'
import renderLeiningTitle from '../components/render-leining-title.ts'
import { aliyahRef, countsAsPracticed, localDay, type PracticeLog } from '../practice/practice-log.ts'
import type { RecordingArrival } from '../practice/recording-arrivals.ts'
import { generateUrl } from '../view-model/navigation/url-parser.ts'

export type HomeAliyahIndex = number | 'Maftir'

export interface HomeAliyah {
  index: HomeAliyahIndex
  /** The aliyah's English name, such as Revi'i. */
  label: string
  hash: string
  /** Where the aliyah starts; practice is matched to it by this. */
  ref: string
  recordingId: string | null
}

/** One dated Torah reading, as My Space shows it. */
export interface HomeReading {
  runId: string
  hash: string
  english: string
  hebrew: string
  date: Date
  daysAway: number
  shabbat: boolean
  aliyot: HomeAliyah[]
}

const DAY_MS = 86_400_000
const JOURNAL_DAYS = 21
const CALENDAR_WEEKS = 5
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const daysBetween = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS)

/** The Torah readings from today on, soonest first. */
export function upcomingReadings(
  leinings: readonly LeiningInstance[],
  recordings: AudioRecording[],
  narratorId: string,
  today: Date,
  count = 12
): HomeReading[] {
  const readings: HomeReading[] = []
  for (const leining of leinings) {
    if (readings.length === count) break
    const daysAway = daysBetween(today, leining.date.date)
    const run = leining.runs.find(candidate => candidate.type === LeiningRunType.Main && candidate.scroll === 'torah')
    if (daysAway < 0 || !run) continue
    readings.push({
      runId: run.id,
      hash: generateUrl(run),
      english: englishLeiningTitle(leining).replace(/^Parshat\s+/i, ''),
      hebrew: renderLeiningTitle(leining, { forCalendar: true }),
      date: startOfDay(leining.date.date),
      daysAway,
      shabbat: leining.date.date.getDay() === 6,
      aliyot: run.aliyot.flatMap(aliyah => aliyah.index === undefined ? [] : [{
        index: aliyah.index,
        label: aliyahLabel(aliyah.index, run, 'en'),
        hash: generateUrl(run, aliyah.start),
        ref: aliyahRef(aliyah.start, leining.weekday ? run.id : undefined),
        recordingId: findRecordingForRun({ narratorId, run, aliyahIndex: aliyah.index, recordings })?.id ?? null,
      }]),
    })
  }
  return readings.sort((a, b) => a.daysAway - b.daysAway)
}

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' })

/** Relative words for a reading's day: "this Shabbat", "next Shabbat", then a count of weeks. */
export function relativeDay(reading: Pick<HomeReading, 'date' | 'daysAway' | 'shabbat'>) {
  if (reading.daysAway === 0) return 'today'
  if (reading.daysAway === 1) return 'tomorrow'
  const day = reading.shabbat ? 'Shabbat' : weekday.format(reading.date)
  if (reading.daysAway <= 6) return 'this ' + day
  if (reading.daysAway <= 13) return 'next ' + day
  return 'in ' + Math.round(reading.daysAway / 7) + ' weeks'
}

/** The aliyot someone reads, or the whole reading until they have chosen. */
function chosenAliyot(reading: HomeReading, mine: readonly HomeAliyahIndex[]) {
  const chosen = reading.aliyot.filter(aliyah => mine.includes(aliyah.index))
  return chosen.length ? chosen : reading.aliyot
}

/** The aliyot of this reading that have been practiced. */
export function practicedAliyot(reading: HomeReading, log: PracticeLog): HomeAliyahIndex[] {
  const practiced = new Set(log.entries.filter(countsAsPracticed).map(entry => entry.ref))
  return reading.aliyot.filter(aliyah => practiced.has(aliyah.ref)).map(aliyah => aliyah.index)
}

export interface JournalLine {
  day: string
  kind: 'arrived' | 'practiced' | 'read'
  aliyot: HomeAliyahIndex[]
  minutes?: number
}

/** What happened on which day for a reading: recordings arriving, practice, and the day it is read. */
export function readingJournal(
  reading: HomeReading,
  mine: readonly HomeAliyahIndex[],
  log: PracticeLog,
  arrivals: readonly RecordingArrival[],
  today: Date
): JournalLine[] {
  const aliyot = chosenAliyot(reading, mine)
  const since = localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - JOURNAL_DAYS))
  const lines = new Map<string, JournalLine & { seconds: number }>()
  const lineFor = (day: string, kind: JournalLine['kind']) => {
    const key = day + kind
    const line = lines.get(key) ?? { day, kind, aliyot: [], seconds: 0 }
    lines.set(key, line)
    return line
  }
  for (const aliyah of aliyot) {
    for (const entry of log.entries) {
      if (entry.ref !== aliyah.ref || entry.day < since || !countsAsPracticed(entry)) continue
      const line = lineFor(entry.day, 'practiced')
      if (!line.aliyot.includes(aliyah.index)) line.aliyot.push(aliyah.index)
      line.seconds += entry.audioSeconds + entry.activeSeconds
    }
    for (const arrival of arrivals) {
      if (arrival.id !== aliyah.recordingId || arrival.day < since) continue
      lineFor(arrival.day, 'arrived').aliyot.push(aliyah.index)
    }
  }
  lineFor(localDay(reading.date), 'read').aliyot.push(...aliyot.map(aliyah => aliyah.index))
  const order = { arrived: 0, practiced: 1, read: 2 }
  return [...lines.values()]
    .sort((a, b) => a.day.localeCompare(b.day) || order[a.kind] - order[b.kind])
    .map(({ seconds, ...line }) => line.kind === 'practiced' ? { ...line, minutes: Math.max(1, Math.round(seconds / 60)) } : line)
}

export interface CalendarDay {
  date: Date
  past: boolean
  today: boolean
  reading: boolean
  practiced: boolean
  arrived: boolean
}

/** Whole weeks from this Sunday through the reading, at most five, with the journal's days marked. */
export function readingCalendar(reading: HomeReading, journal: readonly JournalLine[], today: Date): CalendarDay[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay())
  const weeks = Math.min(CALENDAR_WEEKS, Math.ceil((daysBetween(start, reading.date) + 1) / 7))
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    const day = localDay(date)
    const offset = daysBetween(today, date)
    return {
      date,
      past: offset < 0,
      today: offset === 0,
      reading: day === localDay(reading.date),
      practiced: journal.some(line => line.kind === 'practiced' && line.day === day),
      arrived: journal.some(line => line.kind === 'arrived' && line.day === day),
    }
  })
}

/** The Sunday that starts this week, as a local day. */
export function weekStartDay(today: Date) {
  return localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay()))
}
