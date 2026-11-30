// Data for the navigation prototype. Readings, dates and recordings are real; everything
// personal (preparing, bookmarks, progress, downloads) is sample data for the design review.
import { HDate, Sedra, parshiot } from '@hebcal/core'
import { recordingWorkRows } from '../../../../app/data/about-progress.ts'
import chayeiSarah from '../../../../text/pages/torah/23.json'

export interface Parsha { index: number; name: string; hebrew: string; recorded: boolean }
export interface Book { name: string; hebrew: string; parshiot: Parsha[] }

// One cue file per recorded parsha folder, such as "05 chayei-sarah"; keys only, nothing loads.
const recorded = new Set(Object.keys(import.meta.glob('/audio-cues/yoni-davidov/*/1.json'))
  .map(path => Number(/\/(\d+) [^/]+\/1\.json$/.exec(path)?.[1]) - 1))
// The app's own spellings, numbered 1-54; the calendar library only supplies dates.
const names = new Map(recordingWorkRows.filter(row => row.number).map(row => [row.number as number, row]))
const parsha = (index: number): Parsha => ({ index, name: names.get(index + 1)?.parshaEnglish ?? parshiot[index],
  hebrew: names.get(index + 1)?.parshaHebrew ?? parshiot[index], recorded: recorded.has(index) })
const bookRanges: [string, string, number, number][] = [
  ['Bereshit', 'בראשית', 0, 12], ['Shemot', 'שמות', 12, 23], ['Vayikra', 'ויקרא', 23, 33],
  ['Bamidbar', 'במדבר', 33, 43], ['Devarim', 'דברים', 43, 54],
]
export const books: Book[] = bookRanges.map(([name, he, from, to]) => ({
  name, hebrew: he, parshiot: Array.from({ length: to - from }, (_, i) => parsha(from + i)).filter(p => p.name),
}))
export const recordedCount = recorded.size

export interface Upcoming { date: Date; parsha: Parsha; daysAway: number }
export function upcoming(today = new Date(), count = 3): Upcoming[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const result: Upcoming[] = []
  for (let week = 0; result.length < count && week < 8; week++) {
    const date = new Date(start)
    date.setDate(start.getDate() + ((6 - start.getDay() + 7) % 7) + week * 7)
    const hd = new HDate(date)
    const names = new Sedra(hd.getFullYear(), false).get(hd)
    const index = parshiot.indexOf(names[0])
    if (index < 0) continue
    result.push({ date, parsha: parsha(index), daysAway: Math.round((date.getTime() - start.getTime()) / 86_400_000) })
  }
  return result
}

export const aliyahNames = ['Rishon', 'Sheni', 'Shlishi', "Revi'i", 'Chamishi', 'Shishi', "Shvi'i"]

// Sample personal data, shaped like what the app stores on the device.
export const sample = {
  preparing: { parshaIndex: 5, aliyot: [4, 5, 6, 7], practiced: [4, 5], reminder: 'Sunday and Wednesday at 7:30 pm' },
  continueReading: { parshaIndex: 4, aliyah: 3, position: '1:48', length: '4:12' },
  bookmarks: [
    { label: 'Chayei Sarah 24:1', note: 'Start of Revi\'i' },
    { label: 'Toldot 27:30', note: 'Tricky trop' },
    { label: 'Vayera 22:1', note: 'Akeidah' },
  ],
  // Sizes of the real recordings folders on disk.
  downloads: [{ parshaIndex: 4, megabytes: 25.5 }, { parshaIndex: 5, megabytes: 15.8 }],
  newRecordings: [5, 6],
  // What happened on which day, relative to today, for the reading you are preparing (prototype D).
  journal: [
    { dayOffset: -2, kind: 'arrived', aliyot: [5, 6] },
    { dayOffset: -1, kind: 'practiced', aliyot: [4], minutes: 22 },
    { dayOffset: 0, kind: 'practiced', aliyot: [5], minutes: 14 },
  ] as { dayOffset: number; kind: 'arrived' | 'practiced'; aliyot: number[]; minutes?: number }[],
  reminderDays: [0, 3],
  // Time spent in the app this week, by reading. Index -1 means the reading you are preparing.
  study: [
    { dayOffset: -2, parshaIndex: 7, minutes: 12 },
    { dayOffset: -1, parshaIndex: -1, minutes: 22 },
    { dayOffset: 0, parshaIndex: -1, minutes: 14 },
  ],
  storageMegabytes: { recordings: 41.3, text: 2.3, available: 31_800 },
}

export const megillot = [['Esther', 'אסתר', true], ['Shir HaShirim', 'שיר השירים', false], ['Ruth', 'רות', false], ['Eicha', 'איכה', false], ['Kohelet', 'קהלת', false]] as const
export const holidays = [['Rosh Hashanah', 'ראש השנה'], ['Yom Kippur', 'יום כיפור'], ['Sukkot', 'סוכות'], ['Simchat Torah', 'שמחת תורה'], ['Chanukah', 'חנוכה'], ['Purim', 'פורים'], ['Pesach', 'פסח'], ['Shavuot', 'שבועות']] as const
export const allParshiot = books.flatMap(book => book.parshiot)
export const parshaByIndex = (index: number) => allParshiot.find(p => p.index === index) as Parsha
// Relative words first, dates second: "this Shabbat", "next Shabbat", then a count of weeks.
export const relative = (daysAway: number) => daysAway === 0 ? 'today' : daysAway <= 6 ? 'this Shabbat' : daysAway <= 13 ? 'next Shabbat' : `in ${Math.round(daysAway / 7)} weeks`
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
export const clock = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`
export const nextAliyahName = aliyahNames[(sample.preparing.aliyot.find(n => !sample.preparing.practiced.includes(n)) ?? sample.preparing.aliyot[0]) - 1]
// Study time this week, by reading; the sample's -1 stands for the reading you are preparing.
export function studyByReading(preparingIndex: number) {
  const minutesByIndex = new Map<number, number>()
  for (const row of sample.study) {
    const index = row.parshaIndex === -1 ? preparingIndex : row.parshaIndex
    minutesByIndex.set(index, (minutesByIndex.get(index) ?? 0) + row.minutes)
  }
  const rows = [...minutesByIndex].map(([index, minutes]) => ({ parsha: parshaByIndex(index), minutes })).sort((a, b) => b.minutes - a.minutes)
  return { total: rows.reduce((sum, row) => sum + row.minutes, 0), rows }
}

// The opening of Chayei Sarah from Bereshit 23:1, the real Torah text of page 23, without
// the text's paragraph markers such as #(פ).
const pageLines = chayeiSarah as { text: string[][]; verses: { chapter: number; verse: number }[] }[]
const opening = pageLines.findIndex(line => line.verses.some(ref => ref.chapter === 23 && ref.verse === 1))
export const passage: string[] = pageLines.slice(opening, opening + 14)
  .map(line => line.text.flat().join(' ').replace(/#\([^)]*\)/g, '').trim())

export const whatsNew = [
  { title: 'Readings from your phone, always current', body: 'New recordings and corrected highlighting arrive as soon as they are published.' },
  { title: 'Print your Tikkun pages', body: 'Print one aliyah or a whole reading, in the layout you read in.' },
  { title: 'A clearer version number', body: 'Settings shows which version you have and whether it is the latest.' },
]
