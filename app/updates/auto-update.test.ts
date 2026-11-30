import { afterEach, expect, test, vi } from 'vitest'
import { get } from 'svelte/store'
import {
  holdOpeningForUpdate,
  releaseOpening,
  setOpeningCoversPage,
  setReaderIdleCheck,
  UPDATE_BREAK_MS,
  updatingBehindOpening,
  watchReturnAfterBreak,
} from './auto-update.ts'

afterEach(() => {
  vi.useRealTimers()
  setOpeningCoversPage(false)
  releaseOpening()
})

test('only a return after a long enough break counts', () => {
  vi.useFakeTimers()
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState })
  const view = Object.assign(new EventTarget(), { document }) as unknown as Window
  const setVisibility = (state: DocumentVisibilityState) => {
    document.visibilityState = state
    document.dispatchEvent(new Event('visibilitychange'))
  }
  const onReturn = vi.fn()
  const stop = watchReturnAfterBreak(view, onReturn)

  setVisibility('hidden')
  vi.advanceTimersByTime(UPDATE_BREAK_MS - 1)
  setVisibility('visible')
  expect(onReturn).not.toHaveBeenCalled()

  setVisibility('hidden')
  vi.advanceTimersByTime(UPDATE_BREAK_MS)
  setVisibility('visible')
  expect(onReturn).toHaveBeenCalledOnce()

  stop()
  setVisibility('hidden')
  vi.advanceTimersByTime(UPDATE_BREAK_MS)
  setVisibility('visible')
  expect(onReturn).toHaveBeenCalledOnce()
})

test('an update holds the opening doors only while they cover an idle Reader', () => {
  expect(holdOpeningForUpdate()).toBe(false)
  expect(get(updatingBehindOpening)).toBe(false)

  setOpeningCoversPage(true)
  const stopIdleCheck = setReaderIdleCheck(() => false)
  expect(holdOpeningForUpdate()).toBe(false)
  expect(get(updatingBehindOpening)).toBe(false)

  stopIdleCheck()
  expect(holdOpeningForUpdate()).toBe(true)
  expect(get(updatingBehindOpening)).toBe(true)
})
