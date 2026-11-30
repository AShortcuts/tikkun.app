import { expect, test } from 'vitest'
import type {
  LeiningAliyah,
  LeiningRun,
} from '../calendar-model/model-types.ts'
import { aliyahMembershipsAtRef, aliyahMembershipsForFocalLine, resolveActiveAliyahIdentity, type AliyahIdentity } from './aliyah-identity.ts'

const first: AliyahIdentity = { runId: 'rosh-chodesh', index: 1 }
const second: AliyahIdentity = { runId: 'rosh-chodesh', index: 2 }

test('explicit intent selects one valid membership until the focal verse leaves it', () => {
  expect(resolveActiveAliyahIdentity({
    memberships: [first, second],
    explicit: first,
  })).toEqual(first)
  expect(resolveActiveAliyahIdentity({
    memberships: [second],
    explicit: first,
  })).toEqual(second)
})

test('playback and pending navigation take precedence over explicit selection', () => {
  expect(resolveActiveAliyahIdentity({
    memberships: [first, second],
    playback: second,
    pending: first,
    explicit: first,
  })).toEqual(second)
  expect(resolveActiveAliyahIdentity({
    memberships: [first, second],
    pending: second,
    explicit: first,
  })).toEqual(second)
})

test('the most recently started focal membership is the default', () => {
  expect(resolveActiveAliyahIdentity({ memberships: [first, second] })).toEqual(second)
})

test('the newly starting aliyah owns a line shared with the previous aliyah', () => {
  const firstAliyah: LeiningAliyah = {
    index: 1,
    start: { scroll: 'torah', b: 1, c: 1, v: 1 },
    end: { scroll: 'torah', b: 1, c: 2, v: 3 },
  }
  const secondAliyah: LeiningAliyah = {
    index: 2,
    start: { scroll: 'torah', b: 1, c: 2, v: 4 },
    end: { scroll: 'torah', b: 1, c: 2, v: 19 },
  }
  const run = {
    id: 'beresheet',
    aliyot: [firstAliyah, secondAliyah],
  } as LeiningRun

  expect(aliyahMembershipsForFocalLine({
    runs: [run],
    lineRun: run,
    focalRef: { b: 1, c: 2, v: 3 },
    aliyot: [firstAliyah, secondAliyah],
    aliyahStarts: [secondAliyah],
  })).toEqual([{ runId: 'beresheet', index: 2 }])
})

test('focal scripture membership spans overlapping aliyot across separate runs', () => {
  const runs = [
    {
      id: 'main',
      aliyot: [{
        index: 7,
        start: { scroll: 'torah', b: 1, c: 10, v: 1 },
        end: { scroll: 'torah', b: 1, c: 10, v: 5 },
      }],
    },
    {
      id: 'maftir',
      aliyot: [{
        index: 'Maftir',
        start: { scroll: 'torah', b: 1, c: 10, v: 4 },
        end: { scroll: 'torah', b: 1, c: 10, v: 5 },
      }],
    },
  ] as LeiningRun[]

  expect(aliyahMembershipsAtRef(runs, { b: 1, c: 10, v: 3 })).toEqual([
    { runId: 'main', index: 7 },
  ])
  expect(aliyahMembershipsAtRef(runs, { b: 1, c: 10, v: 4 })).toEqual([
    { runId: 'main', index: 7 },
    { runId: 'maftir', index: 'Maftir' },
  ])
})

test('an aliyah that repeats earlier pesukim is not the default over the one read there first', () => {
  // Chol HaMoed Sukkot: the fourth aliyah repeats the first and second.
  const ref = (v: number) => ({ scroll: 'torah' as const, b: 4, c: 29, v })
  const run = {
    id: 'chol-hamoed',
    aliyot: [
      { index: 1, start: ref(17), end: ref(19) },
      { index: 2, start: ref(20), end: ref(22) },
      { index: 3, start: ref(23), end: ref(25) },
      { index: 4, start: ref(17), end: ref(22) },
    ],
  } as LeiningRun
  const active = (v: number, explicit?: AliyahIdentity) =>
    resolveActiveAliyahIdentity({ memberships: aliyahMembershipsAtRef([run], ref(v)), explicit })?.index

  expect(active(17)).toBe(1)
  expect(active(21)).toBe(2)
  expect(active(24)).toBe(3)
  expect(active(21, { runId: 'chol-hamoed', index: 4 })).toBe(4)
  expect(aliyahMembershipsForFocalLine({
    runs: [run], lineRun: run, focalRef: ref(17), aliyot: run.aliyot, aliyahStarts: [run.aliyot[0], run.aliyot[3]],
  }).at(-1)?.index).toBe(1)
  // The line where the second starts still counts the fourth, so choosing the fourth holds there.
  expect(aliyahMembershipsForFocalLine({
    runs: [run], lineRun: run, focalRef: ref(19), aliyot: run.aliyot, aliyahStarts: [run.aliyot[1]],
  }).map(({ index }) => index)).toEqual([4, 2])
})
