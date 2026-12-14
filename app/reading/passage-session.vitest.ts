import { afterEach, expect, test, vi } from 'vitest'
import { audioRecordings } from '../../generated/audio-manifest.ts'
import { loadPassageTokens } from '../audio/passage-tokens.ts'
import { getPassageCuesForRecording } from '../audio/library.ts'
import { createRecordingRangeResolver } from '../audio/recording-ranges.ts'
import { LeiningGenerator } from '../calendar-model/generator.ts'
import { resolveParshaRun } from '../view-model/navigation/parsha-routes.ts'
import { AudioController } from './audio-controller.ts'
import { HighlightController } from './highlight-controller.ts'
import { PassageAudioResolver, type PassageAudioPortion, type PassageAudioResolution } from './passage-audio.ts'
import { createRecordingSession } from './recording-session.ts'

const controllers: AudioController[] = []
afterEach(() => { controllers.splice(0).forEach(controller => controller.destroy()); vi.restoreAllMocks() })

function harness(choose = async (resolution: PassageAudioResolution): Promise<PassageAudioPortion | null> => resolution.portions[0] ?? null, service?: string) {
  const generator = new LeiningGenerator({ ashkenazi: true, israel: false, includeModernHolidays: false })
  const run = service ? generator.parseId(service) :
    resolveParshaRun(generator, 'nitzavim-vayelech', new Date('2026-09-07T12:00:00'))?.run
  if (!run) throw new Error('Missing test reading')
  const audio = document.createElement('audio')
  audio.muted = true
  Object.defineProperty(audio, 'readyState', { value: HTMLMediaElement.HAVE_METADATA })
  Object.defineProperty(audio, 'duration', { value: 20 })
  vi.spyOn(audio, 'load').mockImplementation(() => {})
  vi.spyOn(audio, 'pause').mockImplementation(() => {})
  vi.spyOn(audio, 'play').mockResolvedValue()
  const controller = new AudioController(audio)
  controllers.push(controller)
  const highlightController = new HighlightController(document.createElement('main'))
  const choosePortion = vi.fn(choose)
  const session = createRecordingSession({
    audioController: controller, highlightController,
    passages: new PassageAudioResolver({ recordings: audioRecordings, rangeForRecording: createRecordingRangeResolver(), loadTokens: loadPassageTokens, loadCues: service ? getPassageCuesForRecording : async () => [] }),
    choosePassagePortion: choosePortion,
    library: { findRecording: () => null, findAuthoringRecording: () => null, listRecordings: () => audioRecordings, loadCues: async () => [] },
    display: { resolveRun: () => run, collectTokenKeys: target => loadPassageTokens(run.aliyot.find(a => a.index === target.aliyahIndex)!), waitUntilReady: async () => {}, resolveRunForRecording: () => null },
    authoring: { isActive: () => false, isVisible: () => false, hasSession: () => false, bindSession: async () => {}, clearSession: () => {} },
    presentation: { setCueIndex: () => {}, sessionLoaded: () => {} },
    getNarratorId: () => 'yoni-davidov', recordingMode: false,
  })
  return { run, audio, controller, session, choosePortion }
}

const playPath = (id: string) => audioRecordings.find(recording => recording.id === id)!.playSrc

test('weekday playback clips a fully cued source and joins two recordings for Vayelech', async () => {
  const single = harness(undefined, '2026-11-30:shacharis,main')
  const clipped = await single.session.load({ runId: single.run.id, aliyahIndex: 2 })
  expect(clipped?.recording.id).toBe('vayeshev-1')
  expect(clipped?.segments[0].startTime).toBeGreaterThan(0)
  expect(clipped?.segments[0].endTime).toBeGreaterThan(clipped?.segments[0].startTime ?? 0)
  expect(clipped?.passage?.cueComplete).toBe(true)
  const joined = harness(undefined, '2025-09-22:shacharis,main')
  const result = await joined.session.load({ runId: joined.run.id, aliyahIndex: 3 })
  expect(result?.segments.map(s => s.recording.id)).toEqual(['vayelech-3', 'vayelech-4'])
  expect(result?.passage?.cueComplete).toBe(true)
  if (!result) throw new Error('Missing joined audio')
  joined.controller.seek(result.segments[1].logicalStart + 1)
  expect(new URL(joined.audio.src).pathname).toBe(playPath('vayelech-4'))
})

test('loads combined aliyah five with finite duration and seeks across source files', async () => {
  const { run, audio, session, controller, choosePortion } = harness()
  expect(session.lookup(run, 5).available).toBe(true)
  const loaded = await session.load({ runId: run.id, aliyahIndex: 5 })
  expect(loaded?.segments.map(segment => segment.recording.id)).toEqual(['vayelech-3', 'vayelech-4'])
  const firstDuration = loaded!.segments[0].endTime!
  expect(firstDuration).toBeGreaterThan(0)
  expect(controller.duration).toBeGreaterThan(firstDuration)
  controller.seek(firstDuration + 5)
  expect(new URL(audio.src).pathname).toBe(playPath('vayelech-4'))
  expect(audio.currentTime).toBe(5)
  controller.seek(2)
  expect(new URL(audio.src).pathname).toBe(playPath('vayelech-3'))
  expect(audio.currentTime).toBe(2)
  expect(choosePortion).not.toHaveBeenCalled()
})

test('partial selection loads only the available suffix and cancellation loads nothing', async () => {
  const { run, session, choosePortion } = harness()
  const loaded = await session.load({ runId: run.id, aliyahIndex: 4 })
  expect(choosePortion).toHaveBeenCalledOnce()
  expect(loaded?.status).toBe('partial-passage')
  expect(loaded?.segments.map(segment => segment.recording.id)).toEqual(['vayelech-1', 'vayelech-2'])
  expect(loaded?.passage?.range.start).toMatchObject({ c: 31, v: 1 })
  const cancelled = harness(async () => null)
  expect(await cancelled.session.load({ runId: cancelled.run.id, aliyahIndex: 4 })).toBeNull()
  expect(cancelled.controller.session).toBeNull()
})

test('an untimed excerpt loads its whole containing recording without asking', async () => {
  const { run, audio, session, choosePortion } = harness()
  const loaded = await session.load({ runId: run.id, aliyahIndex: 'Maftir' })
  expect(choosePortion).not.toHaveBeenCalled()
  expect(loaded?.status).toBe('passage')
  expect(loaded?.passage).toMatchObject({ wholeRecording: true, cueComplete: false })
  expect(loaded?.segments.map(segment => [segment.recording.id, segment.startTime, segment.endTime])).toEqual([['vayelech-7', 0, null]])
  expect(new URL(audio.src).pathname).toBe(playPath('vayelech-7'))
})
