import { expect, test } from 'vitest'
import { applyRecordingModePreferences, calculateCaptureRect, getRecordingModeConfig } from './recording-mode.ts'
import type { ReaderPreferences } from './reader-preferences.ts'

const preferences: ReaderPreferences = {
  reducedMotion: 'automatic',
  narratorId: 'custom-narrator',
  playbackRate: 1.35,
  highlightFill: '#123456',
  highlightOpacity: 0.2,
  outlineColor: '#654321',
  outlineWidth: 3,
  outlineOffset: 2,
  radius: 8,
  glow: 2,
  autoScrollWithPlayback: false,
  focalPointMode: 'browser',
  disableShiftNekudotHide: true,
  tapTogglesNekudot: true,
  themeMode: 'dark',
  savedThemes: [],
  activeSavedThemeId: null,
  customBackgroundColor: '#eee6d6',
  customTextColor: '#3b3026',
  readerTextLayout: 'match',
  readerShow: 'parsha',
  readingFontScale: 1,
  verseNumbers: true,
  readerSideMode: 'one',
  readerSideOrder: 'tikkun-right',
}

test('recording mode is enabled through search params without changing hash routing', () => {
  const config = getRecordingModeConfig(
    new URL('https://example.com/?recording=1&audioId=beresheet-1#/torah/parsha/beresheet')
  )

  expect(config).toEqual({
    enabled: true,
    audioId: 'beresheet-1',
  })
})

test('recording mode locks playback and visual preferences', () => {
  expect(applyRecordingModePreferences(preferences)).toMatchObject({
    reducedMotion: 'off',
    narratorId: 'custom-narrator',
    playbackRate: 1,
    autoScrollWithPlayback: true,
    focalPointMode: 'reader',
    disableShiftNekudotHide: false,
    tapTogglesNekudot: false,
    themeMode: 'light',
  })
})

test('capture rect applies margin and stays inside the viewport', () => {
  expect(calculateCaptureRect({
      contentRect: { x: 300, y: 40, width: 900, height: 1000 },
      viewport: { width: 1280, height: 720 },
      margin: 48,
    })).toEqual({ x: 252, y: 0, width: 996, height: 720 })
})
