import type { LeiningAliyah, LeiningRun } from '../calendar-model/model-types.ts'
import { compareRefs, containsRef } from '../calendar-model/ref-utils.ts'
import type { Ref } from '../ref.ts'

export type AliyahIndex = Exclude<LeiningAliyah['index'], undefined>

export type AliyahIdentity = {
  runId: string
  index: AliyahIndex
}

export function aliyahIdentity(run: LeiningRun, index: AliyahIndex): AliyahIdentity {
  return { runId: run.id, index }
}

export function isSameAliyahIdentity(
  left: AliyahIdentity | null | undefined,
  right: AliyahIdentity | null | undefined
) {
  return Boolean(
    left && right && left.runId === right.runId && left.index === right.index
  )
}

export function parseAliyahIndex(value: string | null | undefined): AliyahIndex | null {
  if (value === 'Maftir') return 'Maftir'
  const index = Number(value)
  return Number.isInteger(index) && index >= 1 && index <= 8 ? index : null
}

/**
 * Orders one run's overlapping aliyot so the one a reader is in comes last: the
 * latest to start, and of aliyot that start together the one read first. The
 * aliyah that repeats earlier pesukim, as רביעי does on Chol HaMoed Sukkot, is
 * then current only when it is chosen or playing.
 */
export function aliyotInActiveOrder(aliyot: readonly LeiningAliyah[]) {
  return aliyot
    .map((aliyah, readOrder) => ({ aliyah, readOrder }))
    .sort((left, right) =>
      compareRefs(left.aliyah.start, right.aliyah.start) || right.readOrder - left.readOrder)
    .map(({ aliyah }) => aliyah)
}

export function aliyahMembershipsAtRef(runs: LeiningRun[], ref: Ref) {
  return runs.flatMap((run) =>
    aliyotInActiveOrder(run.aliyot).flatMap((aliyah) =>
      aliyah.index && containsRef(aliyah, ref)
        ? [aliyahIdentity(run, aliyah.index)]
        : []
    )
  )
}

export function aliyahMembershipsForFocalLine({
  runs,
  lineRun,
  focalRef,
  aliyot,
  aliyahStarts,
}: {
  runs: LeiningRun[]
  lineRun?: LeiningRun
  focalRef?: Ref
  aliyot: LeiningAliyah[]
  aliyahStarts: LeiningAliyah[]
}) {
  const identitiesFor = (candidates: LeiningAliyah[]) =>
    lineRun
      ? aliyotInActiveOrder(candidates).flatMap((aliyah) =>
          aliyah.index ? [aliyahIdentity(lineRun, aliyah.index)] : []
        )
      : []

  const starts = identitiesFor(aliyahStarts)
  if (starts.length) {
    // The newly starting aliyah owns the line. An aliyah read later that repeats
    // this pasuk stays a member, so it is kept while it is the chosen one.
    const readOrder = (aliyah: LeiningAliyah) =>
      lineRun?.aliyot.findIndex((candidate) => candidate.index === aliyah.index) ?? -1
    const repeating = (lineRun?.aliyot ?? []).filter((aliyah) =>
      aliyahStarts.some((start) =>
        start.index !== aliyah.index &&
        readOrder(aliyah) > readOrder(start) &&
        containsRef(aliyah, start.start)) &&
      !aliyahStarts.some((start) => start.index === aliyah.index))
    return [...identitiesFor(repeating), ...starts]
  }
  if (focalRef) return aliyahMembershipsAtRef(runs, focalRef)
  return identitiesFor(aliyot)
}

export function resolveActiveAliyahIdentity({
  memberships,
  playback,
  pending,
  explicit,
}: {
  memberships: AliyahIdentity[]
  playback?: AliyahIdentity | null
  pending?: AliyahIdentity | null
  explicit?: AliyahIdentity | null
}) {
  if (playback) return playback
  if (pending) return pending
  if (!memberships.length) return null

  const explicitMatch = memberships.find((membership) =>
    isSameAliyahIdentity(membership, explicit)
  )
  if (explicitMatch) return explicitMatch

  return memberships[memberships.length - 1]
}
