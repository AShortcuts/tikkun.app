import { HDate, months } from '@hebcal/hdate'
import { getSedra } from '@hebcal/core/dist/esm/sedra'
import { getLeyningForParsha } from '@hebcal/leyning/dist/esm/leyning'
import { Locale } from '@hebcal/leyning/dist/esm/locale'
import type { LeyningNames } from '@hebcal/leyning/dist/esm/types'

export const weekdayLabel = 'Monday, Thursday & Prior Shabbat Mincha'
export const weekdayExplanation = 'At Mincha on the preceding Shabbat, we begin the upcoming parsha. We usually repeat these three aliyot on Monday and Thursday mornings. Special readings can replace them.'

export function weekdayTitle(name: LeyningNames) {
  const en = name.en === 'Bereshit' ? 'Beresheet' :
    name.en === 'Vezot Haberakhah' ? 'Vezot Haberacha' : name.en
  return { en: `Parshat ${en}`, he: Locale.hebrewStripNikkud(name.he) }
}

/** Look for the next weekly reading, even when a festival displaces Shabbat morning. */
export function shabbatMincha(date: HDate, israel: boolean) {
  const simchat = new HDate(israel ? 22 : 23, months.TISHREI, date.getFullYear())
  for (let offset = 7; offset <= 35; offset += 7) {
    const day = date.add(offset, 'day')
    if (date.abs() < simchat.abs() && day.abs() >= simchat.abs())
      return getLeyningForParsha('Vezot Haberakhah')
    const next = getSedra(day.getFullYear(), israel).lookup(day)
    if (!next.chag) return getLeyningForParsha(next.parsha)
  }
  throw new Error(`No upcoming parsha for ${date}`)
}
