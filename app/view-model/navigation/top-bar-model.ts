import { isSameLeiningDate } from '../../calendar-model/generator.ts'
import {
  readingTitle,
  type LeiningAliyah,
  type LeiningInstance,
  type LeiningRun,
} from '../../calendar-model/model-types.ts'
import { aliyahName } from '../aliyah-labeller.ts'
import type { RenderedLineInfo, ScrollViewModel } from '../scroll-view-model.ts'
import { hasScrollData } from '../../location.ts'

/** The information and link targets displayed in the top navigation bar. */
export interface TopBarInfo {
  /**
   * The range of עלייה labels describing the lines on the screen.
   * This may contain:
   *  - 0 elements for a מגילה or הפטרה
   *  - 0 elements, if the screen is entirely before the first עלייה in a run.
   *  - 1 element, if the screen is entirely contained within a single עלייה.
   *    - Or if the screen contains the beginning or end of the run, and no
   *      other עלייה boundaries.
   *  - 2 elements, if there are one or more עלייה boundaries on the sceen.
   */
  aliyahRange: string[]

  /**
   * The run containing the center line.
   * If the center line is not in a run, the run containing any visible line.
   * If the screen is entirely before the first עלייה in a run, this will be null.
   */
  currentRun: LeiningRun | null

  /**
   * The target for the Previous link.
   * This will point to the first run in the instance before `currentRun`.
   * Will be null only if `currentRun` is null.
   */
  previousLink: Link | null
  /**
   * The target for the Next link.
   * This will point to the first run in the instance after `currentRun`.
   * Will be null only if `currentRun` is null.
   */
  nextLink: Link | null

  /**
   * Other runs in the same leining instance as `currentRun`, if any.
   * These will usually be in other scrolls, except for
   * שביעי and מפטיר in HolidayViewModel.
   */
  relatedRuns: Link[]
}

export interface Link {
  targetRun: LeiningRun
  /** Will omit context if the same as the current run. */
  label: string
}

interface AliyahReference {
  run: LeiningRun
  aliyah: LeiningAliyah
}

/**
 * Generates a `TopBarInfo` as the user scrolls.
 *
 * This class caches all computed information to minimize work
 * triggered by scroll events.
 *
 * The class state is only used as a cache; it can be reused
 * across ScrollViewModel instances.
 */
export class TopBarTracker {
  private currentInfo: Readonly<TopBarInfo> = {
    aliyahRange: [],
    currentRun: null,
    previousLink: null,
    nextLink: null,
    relatedRuns: [],
  }
  // These are only used as a cache.
  private firstAliyah: AliyahReference | null = null
  private lastAliyah: AliyahReference | null = null

  get info() {
    return this.currentInfo
  }

  setLine(
    model: ScrollViewModel,
    lines: {
      first: RenderedLineInfo | null
      center: RenderedLineInfo | null
      last: RenderedLineInfo | null
    }
  ) {
    const newInfo = { ...this.currentInfo }

    const firstAliyah = lines.first?.aliyot[0] ?? lines.center?.aliyot[0]
    const lastAliyah = lines.last?.aliyot[0] ?? lines.center?.aliyot[0]

    const run = lines.center?.run ?? lines.last?.run ?? lines.first?.run
    if (!run) return this.currentInfo
    newInfo.currentRun = run

    if (
      newInfo.currentRun !== this.currentInfo.currentRun &&
      newInfo.currentRun
    ) {
      newInfo.relatedRuns = newInfo.currentRun.leining.runs
        .filter((run) => hasScrollData(run.scroll))
        .map((run) => ({
          // Use aliyahName() to turn שביעי into חתן בראשית.
          label: aliyahName(run.aliyot[0].index, run) || run.type,
          targetRun: run,
        }))

      if (run.leining.kind === 'parsha') {
        const index = model.relevantRuns.findIndex(candidate => candidate.id === run.id)
        const link = (targetRun: LeiningRun | undefined): Link | null => targetRun
          ? { targetRun, label: readingTitle(targetRun.leining).he }
          : null
        newInfo.previousLink = link(model.relevantRuns[index - 1])
        newInfo.nextLink = link(model.relevantRuns[index + 1])
      } else {
        const currentDate = run.leining.date
        const allInstances = nearbyServices(model, run.leining)
        const instanceIndex = allInstances.findIndex(
          (o) =>
            o.date.id === currentDate.id &&
            o.id === newInfo.currentRun?.leining.id
        )
        newInfo.previousLink = createInstanceLink(
          allInstances[instanceIndex - 1],
          newInfo.currentRun
        )
        newInfo.nextLink = createInstanceLink(
          allInstances[instanceIndex + 1],
          newInfo.currentRun
        )
      }
    }

    if (newInfo.currentRun?.scroll !== 'torah') {
      // Only חומש has עלייה labels at all.
      newInfo.aliyahRange = []
    } else if (
      // If the עלייה range didn't change, don't recompute.
      firstAliyah !== this.firstAliyah?.aliyah ||
      lastAliyah !== this.lastAliyah?.aliyah ||
      // If the run changed, update labels for עליות in the other run.
      newInfo.currentRun !== this.currentInfo.currentRun
    ) {
      this.firstAliyah = toTuple(firstAliyah)
      this.lastAliyah = toTuple(lastAliyah)
      if (firstAliyah || lastAliyah) {
        newInfo.aliyahRange = this.generateAliyahRange(newInfo.currentRun)
      }

      function toTuple(
        aliyah: LeiningAliyah | undefined
      ): AliyahReference | null {
        if (!aliyah) return null
        return {
          aliyah,
          run: Object.values(lines).find((l) => l?.aliyot.includes(aliyah))!
            .run!,
        }
      }
    }

    this.currentInfo = newInfo
    return this.currentInfo
  }

  private generateAliyahRange(currentRun: LeiningRun): string[] {
    return (
      this.firstAliyah?.aliyah === this.lastAliyah?.aliyah
        ? [this.firstAliyah]
        : [this.firstAliyah, this.lastAliyah]
    )
      .filter((a): a is NonNullable<typeof a> => a != null)
      .map((a) => {
        // Pass isEnd to label ראשון instead of repeating the leining name.
        const label = aliyahName(a.aliyah.index, a.run, { isEnd: true })
        return a.run === currentRun
          ? label
          : `${readingTitle(a.run.leining).he} ${label}`
      })
  }
}

function nearbyServices(model: ScrollViewModel, current: LeiningInstance) {
  const all = current.weekday || model.generator.settings.allReadings
  return model.generator.aroundDate(current.date.date, all)
    // Keep repeated dates when navigating scheduled services, including Monday and Thursday.
    .filter(day => all || day.id === current.date.id || !isSameLeiningDate(day, current.date))
    .flatMap(day => day.leinings)
    .filter(service => service.runs.some(run => hasScrollData(run.scroll)))
}

function createInstanceLink(
  target: LeiningInstance | undefined,
  currentRun: LeiningRun
): Link | null {
  const targetRun = target?.runs.find((run) => hasScrollData(run.scroll))
  if (!target || !targetRun) return null

  return {
    targetRun,
    label: [
      target.date.id === currentRun.leining.date?.id && !target.weekday && !currentRun.leining.weekday
        ? '' : readingTitle(target).he,
      target.id,
    ]
      .join(' ')
      .trim(),
  }
}
