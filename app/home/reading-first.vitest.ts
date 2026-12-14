import { tick } from 'svelte'
import { afterEach, expect, test, vi } from 'vitest'
import { LeiningGenerator } from '../calendar-model/generator.ts'
import { buildParshaPickerModel } from '../components/parsha-picker-model.ts'
import { createMount } from '../lifecycle/mount.ts'
import { createHomeShell } from './home-shell.ts'

let destroy: (() => void) | undefined

afterEach(() => {
  destroy?.()
  vi.useRealTimers()
})

async function showHome(compact = true) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 14, 10))
  let israel = false
  const navigate = vi.fn()
  destroy = createMount()(scope => {
    const home = createHomeShell(scope, document, {
      storage: sessionStorage,
      viewport: { mode: compact ? 'compact' : 'wide', isCompact: () => compact, onChange: () => vi.fn() },
      narratorId: () => '',
      schedule: () => ({
        israel,
        model: buildParshaPickerModel(new LeiningGenerator({ israel, ashkenazi: true, includeModernHolidays: false })),
      }),
      setIsrael: value => { israel = value },
      recordings: () => [],
      bookmarks: () => [],
      navigate,
      openCheckpoint: vi.fn(),
      openSettings: vi.fn(),
      openMedia: vi.fn(),
      openAbout: vi.fn(),
      turnOffPreview: async () => true,
    })
    home.open()
  })
  await tick()
  return navigate
}

function element(selector: string) {
  const node = document.querySelector<HTMLElement>(`[data-target-id="home-shell"] ${selector}`)
  if (!node) throw new Error(`Missing My Space control: ${selector}`)
  return node
}

async function click(selector: string) {
  element(selector).click()
  await tick()
}

test('Reading first pairs the selected weekday with its own Shabbat and keeps the date across tabs', async () => {
  const navigate = await showHome()
  expect(document.querySelectorAll('[data-day]')).toHaveLength(7)
  expect(element('.read').textContent).toContain('Read Vayigash')
  expect(document.querySelectorAll('.short-choices a')).toHaveLength(3)
  await click('.companion')
  expect(document.querySelectorAll('.full-choices a')).toHaveLength(8)
  expect(element('.full-choices a').getAttribute('href')).toContain('2026-12-19:shacharis')
  await click('.expand')
  await click('[data-day="2026-12-12"]')
  await click('.services button:nth-child(2)')
  await click('[aria-label="Library"]')
  await click('[aria-label="My Space"]')
  expect(document.querySelectorAll('[data-day]')).toHaveLength(31)
  expect(element('.read').getAttribute('href')).toBe('#/run/2026-12-12:mincha,main')
  await click('.short-choices a:nth-child(2)')
  expect(navigate).toHaveBeenCalledWith('#/run/2026-12-12:mincha,main/1-44-21/aliyah/2')
})

test('empty days, special services, and regional changes use the dated schedule', async () => {
  const navigate = await showHome()
  await click('[data-day="2026-12-15"]')
  expect(element('.reading-paper').textContent).toContain('No Torah reading')
  await click('.next')
  expect(element('time').getAttribute('datetime')).toBe('2026-12-17')
  await click('.expand')
  await click('[data-day="2026-12-10"]')
  expect(document.querySelectorAll('.full-choices a')).toHaveLength(4)
  expect(document.querySelector('.short-choices')).toBeNull()
  await click('.month-title')
  const input = element('input[type="date"]')
  if (!(input instanceof HTMLInputElement)) throw new Error('Expected a date field')
  input.value = '2026-05-25'
  await click('form button')
  expect(element('.read').textContent).toContain('Nasso')
  await click('.region')
  expect(element('.read').textContent).toContain("Beha'alotcha")
  expect(element('time').getAttribute('datetime')).toBe('2026-05-25')
  await click('.read')
  expect(navigate).toHaveBeenCalledWith('#/run/2026-05-25:shacharis,main')
})

test('wide My Space retains the upcoming reading and recording strip', async () => {
  await showHome(false)
  expect(element('.hero .lead').textContent).toContain('Vayigash')
  expect(element('.hero .strip').children).toHaveLength(8)
  expect(document.querySelector('.reading-paper')).toBeNull()
})
