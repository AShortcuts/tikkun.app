import type { RefWithScroll, ScrollName } from '../ref.ts'

/**
 * Describes a single date that contains one or more leinings (in separate davenings).
 *
 * This is used as a container of leinings.
 * In the UI, it's only used directly in the picker.
 *
 * The following days can contain multiple leinings:
 *  - תשעה באב
 *  - יום כיפור
 *  - שמחת תורה
 *
 */
export interface LeiningDate {
  /** The calendar date (including year) being described. */
  date: Date

  /** The URL-safe string (describing the date) that identifies this instance. */
  id: string

  /** The user-friendly title displayed in the picker UI. */
  title: { en: string; he: string }

  /** The ordered list of leinings on this date. */
  leinings: LeiningInstance[]
}

export function isLeiningDate(obj: unknown): obj is LeiningDate {
  if (typeof obj !== 'object' || !obj) return false
  const { date, leinings } = obj as LeiningDate
  return date instanceof Date && Array.isArray(leinings)
}

/**
 * The minyan that contains a leining.
 * The enum values are used in UI.
 */
export enum LeiningInstanceId {
  Shacharis = 'שחרית',
  Mincha = 'מנחה',
  Maariv = 'מעריב',
  Megillah = 'מגילה',
}

/**
 * Describes a single leining (during a single davening).
 * A single instance may contain multiple ספרי תורה, and possibly also a הפטרה.
 */
export interface LeiningInstance {
  kind: 'service'
  /** The short division may have a different parsha from the morning service. */
  weekday?: boolean
  title?: LeiningDate['title']
  /** The date that this is leined on. */
  date: LeiningDate

  /** The minyan that this is leined in. */
  id: LeiningInstanceId

  /**
   * True if this calendar service contains the regular פרשת השבוע.
   * Reading context, rather than this flag, determines reader navigation.
   */
  isParsha: boolean

  /** The near-contiguous runs within this ספר.  This will usually have exactly 1 entry. */
  runs: LeiningRun[]
}

/** A study reading has a stable identity and no calendar occurrence. */
export interface ParshaReading {
  kind: 'parsha'
  pointedTitle?: string
  weekday?: boolean
  slug: string
  title: { en: string; he: string }
  id: LeiningInstanceId.Shacharis
  isParsha: true
  date?: never
  runs: LeiningRun[]
}

export type ReadingInstance = LeiningInstance | ParshaReading

export function readingTitle(reading: ReadingInstance) {
  return reading.kind === 'parsha' ? reading.title : reading.title ?? reading.date.title
}

export function isLeiningInstance(obj: unknown): obj is LeiningInstance {
  if (typeof obj !== 'object' || !obj) return false
  const { kind, date, id, runs } = obj as LeiningInstance
  return (
    kind === 'service' && typeof date === 'object' && typeof id === 'string' && Array.isArray(runs)
  )
}

/**
 * The עלייה or context that a leining run is leined as.
 * The enum values are used in UI.
 */
export enum LeiningRunType {
  /** The main group of 3-8 עלייות */
  Main = 'Main',
  /** The 7th עלייה when leined from a separate ספר תורה (either חנוכה or ארבע פרשיות) */
  LastAliyah = 'שביעי',
  /** The מפטיר, when not leined from the end of the פרשה. */
  Maftir = 'מפטיר',
  Haftarah = 'הפטרה',
  Megillah = 'מגילה',
}

/** A near-contiguous group of עליות from a single ספר תורה (or קלף). */
export interface LeiningRun {
  /** The leining containing this run. */
  leining: ReadingInstance

  type: LeiningRunType

  /** Stable reading identity: either a dated service run or a canonical parsha run. */
  id: string

  /** The ספר being leined from (either `torah` or a נביא). */
  scroll: ScrollName

  /**
   * The עליות contained within this run.
   *  - For `Main`, this can have any length between 3 and 8.
   *  - For `Haftarah`, this can have multiple entries when there are skips.
   *  - For all other types, this will have exactly 1 entry.
   * The entries may overlap (eg, ראש חודש), or have gaps (eg, תענית).
   */
  aliyot: LeiningAliyah[]
}

export function isLeiningRun(obj: unknown): obj is LeiningRun {
  if (typeof obj !== 'object' || !obj) return false
  const { leining, type, aliyot } = obj as LeiningRun
  return (
    typeof leining === 'object' &&
    typeof type === 'string' &&
    Array.isArray(aliyot)
  )
}

export interface LeiningAliyah {
  /**
   * The position in this reading (1 through 8, or Maftir).
   * Unset in leinings that consist of one Aliyah (הפטרה or מגילה).
   */
  index?: number | 'Maftir'
  role?: 'chatan-torah' | 'chatan-beresheet'
  start: RefWithScroll
  end: RefWithScroll
}
