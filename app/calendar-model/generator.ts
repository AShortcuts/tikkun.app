import { HDate, months } from '@hebcal/hdate'
import type {
  LeiningAliyah,
  LeiningDate,
  LeiningInstance,
  LeiningRun,
} from './model-types.ts'
import { LeiningInstanceId, LeiningRunType } from './model-types.ts'
import type { UserSettings } from './user-settings.ts'
import type {
  Aliyah,
  AliyotMap,
  LeyningBase,
  LeyningParshaHaShavua,
  LeyningShabbatHoliday,
} from '@hebcal/leyning/dist/esm/types'
import {
  invert,
  fromISODateString,
  toISODateString,
  last,
  arrayEquals,
} from './utils.ts'
import { toLeiningAliyah, toAliyahIndex } from './hebcal-conversions.ts'
import { isSameRun } from './ref-utils.ts'
import { getSedra } from '@hebcal/core/dist/esm/sedra'
import { getLeyningOnDate } from '@hebcal/leyning/dist/esm/getLeyningOnDate'
import { Locale } from '@hebcal/leyning/dist/esm/locale'
import { shabbatMincha, weekdayTitle } from './weekday.ts'

export function isSameLeiningDate(a: LeiningDate, b: LeiningDate) {
  return arrayEquals(a.leinings, b.leinings, isSameLeiningInstance)
}
export function isSameLeiningInstance(a: LeiningInstance, b: LeiningInstance) {
  return arrayEquals(a.runs, b.runs, isSameLeiningRun)
}
export function isSameLeiningRun(a: LeiningRun, b: LeiningRun) {
  return arrayEquals(
    a.aliyot,
    b.aliyot,
    (a, b) => JSON.stringify(a) === JSON.stringify(b)
  )
}

type PartialLeiningRun = Omit<LeiningRun, 'id' | 'scroll' | 'leining'>

const instanceIdtoUrlParam: Record<LeiningInstanceId, string> = {
  [LeiningInstanceId.Megillah]: 'megillah',
  [LeiningInstanceId.Shacharis]: 'shacharis',
  [LeiningInstanceId.Mincha]: 'mincha',
  [LeiningInstanceId.Maariv]: 'maariv',
}
const runTypetoUrlParam: Record<LeiningRunType, string> = {
  [LeiningRunType.Main]: 'main',
  [LeiningRunType.LastAliyah]: 'last-aliyah',
  [LeiningRunType.Maftir]: 'maftir',
  [LeiningRunType.Haftarah]: 'haftara',
  [LeiningRunType.Megillah]: 'megillah',
}

const urlParamToInstanceId = invert(instanceIdtoUrlParam)
const urlParamToRunType = invert(runTypetoUrlParam)

export class LeiningGenerator {
  constructor(readonly settings: UserSettings) {}

  /** Parses the `id` from a `LeiningRun` (eg, from a URL) into the `LeiningRun` that generated it. */
  parseId(id: string): (LeiningRun & { leining: LeiningInstance }) | null {
    const [, date, rawInstanceId, rawRunType] =
      /^([-\d]+):(\w+),([\w-]+)$/.exec(id) ?? []
    const instanceId = urlParamToInstanceId[rawInstanceId as LeiningInstanceId]
    const runType = urlParamToRunType[rawRunType as LeiningRunType]
    if (!date || !instanceId || !runType || !/^\d{4}-\d\d-\d\d$/.test(date)) return null
    const day = fromISODateString(date)
    if (!Number.isFinite(+day) || toISODateString(day) !== date) return null

    const hdate = new HDate(day)
    const leiningDate = this.createLeiningDate(hdate,
      this.settings.allReadings || instanceId === LeiningInstanceId.Mincha || day.getDay() !== 6)
    if (!leiningDate) return null

    const instance = leiningDate.leinings.find((i) => i.id === instanceId)
    return instance?.runs.find((r): r is LeiningRun & { leining: LeiningInstance } =>
      r.type === runType && r.leining.kind !== 'parsha'
    ) ?? null
  }

  /** Catalogue for search, without repeated weekday occurrences. */
  forHebrewYear(year: number): LeiningDate[] {
    return this.generateCalendar({
      start: new HDate(1, months.TISHREI, year),
      until: new HDate(1, months.TISHREI, year + 1),
    })
  }

  upcoming(start: HDate, days: number) {
    return this.generateCalendar({
      start, until: start.add(days, 'day'), allReadings: this.settings.allReadings,
    }).flatMap(day => day.leinings)
  }

  /** Creates all leinings, from בראשית until שמחת תורה, containing a date. */
  forEntireChumash(containing: HDate): LeiningDate[] {
    // Select one day after שמחת תורה
    const untilDay = this.settings.israel ? 23 : 24
    let until = new HDate(untilDay, months.TISHREI, containing.getFullYear())

    // If the user's date is after שמחת תורה, add one year.
    if (until.greg() <= containing.greg())
      until = new HDate(untilDay, months.TISHREI, 1 + containing.getFullYear())

    // Get בראשית from the previous year.
    const parshaFinder = getSedra(until.getFullYear() - 1, this.settings.israel)
    return this.generateCalendar({
      // Hebcal's sedra API retains this spelling; app-facing identities use Beresheet.
      start: parshaFinder.find('Bereshit')!,
      until,
    })
  }

  /**
   * Returns at least one LeiningDate before and after the specified date.
   * Use this to generate previous and next links.
   */
  aroundDate(date: Date, allReadings = this.settings.allReadings): LeiningDate[] {
    const hdate = new HDate(date)
    return this.generateCalendar({
      start: hdate.subtract(8, 'day'),
      until: hdate.add(9, 'day'),
      allReadings,
    })
  }

  private generateCalendar({
    start,
    until,
    allReadings = false,
  }: {
    start: HDate
    until: HDate
    allReadings?: boolean
  }): LeiningDate[] {
    const result: LeiningDate[] = []
    for (
      let date = start;
      date.abs() < until.abs();
      date = date.add(1, 'day')
    ) {
      const leining = this.createLeiningDate(date, allReadings)
      if (leining) result.push(leining)
    }
    return result
  }

  createLeiningDate(date: HDate, allReadings = this.settings.allReadings): LeiningDate | null {
    let leinings = getLeyningOnDate(
      date,
      this.settings.israel,
      /* wantarray */ true
    )
    if (!allReadings) leinings = leinings.filter((o) => !o.weekday)
    if (!leinings.length) return null

    const resultDate: LeiningDate = {
      date: date.greg(),
      id: toISODateString(date.greg()),
      title: {
        en: leinings[0].name.en ?? 'TODO: unknown',
        he: Locale.hebrewStripNikkud(leinings[0].name.he ??
          (leinings[0].name.en === 'Simchat Torah (on Shabbat)' ? 'שמחת תורה (בשבת)' : 'TODO: unknown')),
      },
      leinings: [],
    }
    if (leinings[0].parsha)
      resultDate.title = {
        en: `Parshat ${resultDate.title.en}`,
        he: `פרשת ${resultDate.title.he}`,
      }
    resultDate.leinings = leinings.flatMap((o) => {
      const results: LeiningInstance[] = []
      if (o.weekday) {
        resultDate.title = weekdayTitle(o.name)
        return [this.createInstance({
          date: resultDate, id: LeiningInstanceId.Shacharis, isParsha: false,
          weekday: true, runs: this.runFromAliyot(o.weekday),
        })]
      }
      if (!isNotPlainWeekday(o)) return results
      // Skip the first instance of אסתר, since it's
      // immediately followed by the second instance.
      if (o.megillah && o.name.en !== 'Erev Purim')
        results.push(this.instanceFromMegillah(o.megillah, resultDate))

      // When מעריב only has מגילה, this will be empty.
      const mainLeining = this.instanceFromMainLeining(resultDate, o)
      if (mainLeining.runs.length) results.push(mainLeining)

      const haftara = this.settings.ashkenazi ? o.haft : o.seph
      if (haftara)
        mainLeining.runs.push(this.runFromHaftara(haftara, mainLeining))
      return results
    })
    if (allReadings && date.getDay() === 6 &&
        !resultDate.leinings.some(service => service.id === LeiningInstanceId.Mincha)) {
      const next = shabbatMincha(date, this.settings.israel)
      if (!next.weekday) throw new Error(`Missing Mincha divisions for ${date}`)
      const afternoon = this.createInstance({
        date: resultDate, id: LeiningInstanceId.Mincha, isParsha: false,
        weekday: true, title: weekdayTitle(next.name), runs: this.runFromAliyot(next.weekday),
      })
      const evening = resultDate.leinings.findIndex(service => service.id === LeiningInstanceId.Maariv)
      resultDate.leinings.splice(evening < 0 ? resultDate.leinings.length : evening, 0, afternoon)
    }
    return resultDate
  }

  private instanceFromMainLeining(
    resultDate: LeiningDate,
    o: LeyningShabbatHoliday & LeyningParshaHaShavua
  ) {
    let id = LeiningInstanceId.Shacharis
    if (o.name.en.includes('Mincha')) id = LeiningInstanceId.Mincha
    // Used for Erev Simchat Torah only.
    // Also used for Erev Purim and Erev Tish'a B'Av, but those have no main leinings.
    if (o.name.en.includes('Erev')) id = LeiningInstanceId.Maariv
    const instance = this.createInstance({
      date: resultDate,
      isParsha: !!o.parsha,
      id,
      runs: this.runFromAliyot(o.fullkriyah),
    })
    if (o.name.en === 'Simchat Torah' || o.name.en === 'Simchat Torah (on Shabbat)') {
      for (const aliyah of instance.runs.flatMap(run => run.aliyot)) {
        if (aliyah.end.b === 5 && aliyah.end.c === 34 && aliyah.end.v === 12)
          aliyah.role = 'chatan-torah'
        if (aliyah.start.b === 1 && aliyah.start.c === 1 && aliyah.start.v === 1)
          aliyah.role = 'chatan-beresheet'
      }
    }
    return instance
  }

  private runFromHaftara(
    haftara: Aliyah | Aliyah[],
    leining: LeiningInstance
  ): LeiningRun {
    return this.createRun({
      // Do not pass an index here.
      aliyot: [haftara].flat().map((a) => toLeiningAliyah(a)),
      leining,
      type: LeiningRunType.Haftarah,
    })
  }

  private instanceFromMegillah(
    megillah: AliyotMap,
    date: LeiningDate
  ): LeiningInstance {
    // hebcal declares a separate Aliyah for each chapter.
    // I see no reason for this; merge them.
    const aliyot = Object.values(megillah)
    return this.createInstance({
      date,
      isParsha: false,
      id: LeiningInstanceId.Megillah,
      runs: [
        {
          aliyot: [toLeiningAliyah({ ...aliyot[0], e: last(aliyot).e })],
          type: LeiningRunType.Megillah,
        },
      ],
    })
  }

  private runFromAliyot(aliyot: AliyotMap): PartialLeiningRun[] {
    const results: PartialLeiningRun[] = []
    let currentRun: PartialLeiningRun | undefined
    for (const key in aliyot) {
      if (!Object.prototype.hasOwnProperty.call(aliyot, key)) continue
      const aliyah: LeiningAliyah = toLeiningAliyah(
        aliyot[key],
        toAliyahIndex(key)
      )

      if (currentRun && isSameRun(last(currentRun.aliyot), aliyah)) {
        currentRun.aliyot.push(aliyah)
        continue
      }
      let type = LeiningRunType.Main
      // If we're adding a new run after the first Aliyah, mark it as separate.
      if (key !== '1') type = LeiningRunType.LastAliyah
      if (key === 'M') type = LeiningRunType.Maftir
      currentRun = {
        type,
        aliyot: [aliyah],
      }
      results.push(currentRun)
    }
    return results
  }

  /** Fills in the self-referential `instance` property of `runs`. */
  private createInstance(
    parialInstance: Omit<LeiningInstance, 'kind' | 'runs'> & {
      runs: PartialLeiningRun[]
    }
  ): LeiningInstance {
    const leining: LeiningInstance = { ...parialInstance, kind: 'service', runs: [] }
    leining.runs = parialInstance.runs.map((r) =>
      this.createRun({ ...r, leining })
    )
    return leining
  }

  /** Fills in inferrable properties of a `LeiningRun`. */
  private createRun(run: Omit<LeiningRun, 'id' | 'scroll' | 'leining'> & { leining: LeiningInstance }): LeiningRun {
    return {
      ...run,
      id: `${run.leining.date.id}:${instanceIdtoUrlParam[run.leining.id]},${
        runTypetoUrlParam[run.type]
      }`,
      scroll: run.aliyot[0].start.scroll,
    }
  }
}

function isNotPlainWeekday(o: LeyningBase): o is LeyningShabbatHoliday {
  return 'fullkriyah' in o || 'megillah' in o
}
