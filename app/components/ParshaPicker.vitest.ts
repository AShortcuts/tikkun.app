import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { tick } from 'svelte'
import '../../css/master.css'

import { LeiningGenerator } from '../calendar-model/generator.ts'
import type { UserSettings } from '../calendar-model/user-settings.ts'
import { type NavigationAction } from '../navigation/actions.ts'
import ParshaPicker from './ParshaPicker.ts'

const testSettings: UserSettings = {
  ashkenazi: true,
  includeModernHolidays: false,
  israel: false,
}

const mountedPickers: ReturnType<typeof ParshaPicker>[] = []
let compactLibrarySupported = false

beforeEach(() => {
  // Keep double-portion fixtures stable across Hebrew calendar years.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-02-01T12:00:00Z'))
  vi.spyOn(window, 'matchMedia')
  compactLibrarySupported = false
  setHoverFlyoutSupport(true)
})

function setHoverFlyoutSupport(supported: boolean) {
  vi.mocked(window.matchMedia).mockImplementation(
    (query) =>
      ({
        matches: query === '(max-width: 550px)'
          ? compactLibrarySupported
          : supported,
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => true,
      }) as MediaQueryList
  )
}

afterEach(() => {
  for (const picker of mountedPickers.splice(0)) picker.destroy()
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function mobilePicker() {
  compactLibrarySupported = true
  vi.setSystemTime(new Date(2026, 11, 14, 10))
  const navigate = vi.fn()
  const picker = mountPicker({ navigate })
  async function click(selector: string) {
    const target = picker.querySelector<HTMLElement>(selector)
    if (!target) throw new Error(`Missing Library control ${selector}`)
    target.click()
    await tick()
  }
  return { picker, navigate, click }
}

test('mobile Library retains the reading shortcuts and returns from a book to the selected date', async () => {
  const { picker, click } = mobilePicker()
  expect(picker.querySelectorAll('.mobile-coming-up a')).toHaveLength(3)
  expect(picker.querySelector('.mobile-coming-up a')?.getAttribute('href')).toBe('#/next')
  expect(picker.querySelectorAll('.mobile-library-destination[data-mobile-book]')).toHaveLength(5)
  expect(picker.querySelector('.reading-calendar .reading')).toBeNull()
  await click('[data-day="2026-12-17"]')
  await click('[data-mobile-book="1"]')
  expect(picker.querySelector('.mobile-schedule')?.hasAttribute('hidden')).toBe(true)
  expect(picker.querySelector('.mobile-library-back')?.textContent).toContain('Books')
  await click('.mobile-parsha-list .mobile-parsha-aliyah-toggle')
  expect(picker.querySelector('.mobile-parsha-list .is-expanded h3')?.textContent).toBe('Choose Aliyah')
  await click('.mobile-library-back')
  expect(picker.querySelector('.mobile-schedule')?.hasAttribute('hidden')).toBe(false)
  expect(picker.querySelector('[data-day="2026-12-17"]')?.getAttribute('aria-pressed')).toBe('true')
})

test('Coming Up toggles a date and its reading together in week and month views', async () => {
  const { picker, click } = mobilePicker()
  const today = '[data-day="2026-12-14"][aria-current="date"]'
  const pressed = () => picker.querySelector('[data-day][aria-pressed=true]')
  const details = () => picker.querySelector('.reading-calendar .reading')
  expect(pressed()).toBeNull()
  await click(today)
  expect(pressed()).toBe(picker.querySelector(today))
  expect(details()).not.toBeNull()
  await click(today)
  expect(pressed()).toBeNull()
  expect(details()).toBeNull()
  await click('.reading-calendar .expand')
  await click('[data-day="2026-12-17"]')
  await click('[data-day="2026-12-17"]')
  expect(pressed()).toBeNull()
  expect(details()).toBeNull()
  expect(picker.querySelectorAll('[data-day]')).toHaveLength(31)
})

test('mobile Coming Up expands in place and opens the chosen dated aliyah', async () => {
  const { picker, navigate, click } = mobilePicker()
  const selected = () => picker.querySelector('[data-day][aria-pressed=true]')?.getAttribute('data-day')
  expect(picker.querySelectorAll('[data-day]')).toHaveLength(7)
  await click('[data-day="2026-12-17"]')
  await click('.reading-calendar .expand')
  expect(picker.querySelectorAll('[data-day]')).toHaveLength(31)
  expect(selected()).toBe('2026-12-17')
  await click('[data-day="2026-12-15"]')
  expect(picker.querySelector('.reading-calendar')?.textContent).toContain('No Torah reading')
  await click('.reading-calendar .next')
  expect(selected()).toBe('2026-12-17')
  await click('[data-day="2026-12-12"]')
  await click('.services button:nth-child(2)')
  await click('.reading-calendar .expand')
  expect(selected()).toBe('2026-12-12')
  expect(picker.querySelector('.full-choices h3')?.textContent).toContain('Dec 19')
  await click('.short-choices a:nth-child(2)')
  expect(navigate).toHaveBeenCalledWith('#/run/2026-12-12:mincha,main/1-44-21/aliyah/2')
})

test('mobile books keep the calendar visible and disclose matching weekday capsules', async () => {
  const { picker, navigate, click } = mobilePicker()
  await click('[data-mobile-book="1"]')
  await click('.mobile-parsha-aliyah-toggle')
  const links = (group: string) => Array.from(
    picker.querySelectorAll(`.mobile-aliyah-choices .${group}-choices a`),
    link => link.textContent
  )
  expect(links('full')).toHaveLength(8)
  expect(links('short')).toHaveLength(0)
  await click('.mobile-aliyah-choices .disclosure button')
  expect(links('short')).toEqual(links('full').slice(0, 3))
  await click('.mobile-aliyah-choices .explain')
  expect(picker.textContent).toContain('preceding Shabbat')
  expect(picker.querySelectorAll('[data-day]')).toHaveLength(7)
  await click('.mobile-aliyah-choices .short-choices a')
  expect(navigate).toHaveBeenCalledWith('#/run/weekday:beresheet,main/1-1-1/aliyah/1')
})

test('opens a nested aliyah flyout for a double portion', () => {
  const picker = mountPicker()
  const trigger = findDoublePortionTrigger(picker)

  trigger.dispatchEvent(
    new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
  )
  const group = document.querySelector<HTMLElement>(
    '.aliyah-selection-option.mod-group'
  )
  if (!group) throw new Error('Expected an aliyah group')

  group.dispatchEvent(
    new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
  )

  expect(
    document.querySelectorAll(
      '.aliyah-selection-popup.mod-submenu .aliyah-selection-option'
    )
  ).toHaveLength(8)
  expect(document.querySelector('[role="menu"]')).toBeNull()
  expect(document.querySelector('[role="menuitem"]')).toBeNull()
  expect(trigger.hasAttribute('aria-haspopup')).toBe(false)
  expect(document.querySelectorAll('.aliyah-selection-stack')).toHaveLength(1)
  expect(
    document.querySelectorAll('.aliyah-selection-stack .aliyah-selection-popup')
  ).toHaveLength(2)
})

test('renders and changes the Israel calendar setting', () => {
  const onCalendarSettingsChange = vi.fn()
  const picker = mountPicker({ onCalendarSettingsChange })
  const toggle = picker.querySelector<HTMLInputElement>(
    '[data-target-id="calendar-israel-toggle"]'
  )
  if (!toggle) throw new Error('Expected the Israel calendar toggle')

  expect(toggle.checked).toBe(false)
  toggle.checked = true
  toggle.dispatchEvent(new Event('change', { bubbles: true }))

  expect(onCalendarSettingsChange).toHaveBeenCalledWith({ israel: true })
})

test('opens a parsha at its beginning while its chevron owns aliyah choices', () => {
  const navigate = vi.fn()
  const picker = mountPicker({ navigate })
  const link = [...picker.querySelectorAll<HTMLAnchorElement>('.parsha')]
    .find((candidate) => candidate.textContent?.trim() === 'ויקהל־פקודי')
  if (!link) throw new Error('Expected a double-portion link')

  link.click()

  expect(navigate).toHaveBeenCalledOnce()
  expect(navigate).toHaveBeenCalledWith(link.getAttribute('href'))
  expect(document.querySelector('.aliyah-selection-popup')).toBeNull()

  findDoublePortionTrigger(picker).click()
  expect(document.querySelector('.aliyah-selection-popup')).not.toBeNull()
})

test('shows alias context and navigates structured search results', () => {
  const navigate = vi.fn()
  const picker = mountPicker({ navigate })
  const input = picker.querySelector<HTMLInputElement>('.search-input')
  if (!input) throw new Error('Expected the parsha search input')

  expect(input.getAttribute('aria-label')).toBe('Search readings and settings')
  // "Beresheet" is the visible title; only an off-label alias shows "Matched:".
  inputValue(input, 'Bereshit')
  expect(
    picker
      .querySelector('.search-result-alias')
      ?.textContent?.replace(/\s+/g, '')
  ).toBe('Matched:bereshit')

  inputValue(input, 'Noach 3')
  const result = picker.querySelector<HTMLElement>(
    '[data-result-source="reading"]'
  )
  expect(
    result?.querySelector('.reader-search-label')?.textContent?.trim()
  ).toBe('Parshat Noach')
  expect(
    result?.querySelector('.reader-search-secondary')?.textContent?.trim()
  ).toBe('Aliyah 3 · נח')
  expect(result?.textContent).not.toMatch(/shacharit|שחרית/i)
  input.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
  )
  expect(navigate).toHaveBeenLastCalledWith(
    '#/torah/parsha/noach/1-7-17'
  )

  inputValue(input, 'Genesis 6:9')
  input.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
  )
  expect(navigate).toHaveBeenLastCalledWith('#/torah/1-6-9')
})

function findDoublePortionTrigger(picker: Element) {
  const trigger = [...picker.querySelectorAll<HTMLElement>('[data-aliyah-choice-id]')]
    .find(
      (candidate) =>
        candidate.getAttribute('aria-label') ===
        'Choose aliyah for ויקהל־פקודי'
    )
  if (!trigger) throw new Error('Expected a double-portion trigger')
  return trigger
}

function inputValue(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function mountPicker({
  navigate = vi.fn(),
  onCalendarSettingsChange = vi.fn(),
  getActions = () => [],
  animateOnOpen = false,
  requestClose = vi.fn(),
}: {
  navigate?: (hash: string) => void
  onCalendarSettingsChange?: (settings: { israel: boolean }) => void
  getActions?: () => NavigationAction[]
  animateOnOpen?: boolean
  requestClose?: () => void
} = {}) {
  const generator = new LeiningGenerator(testSettings)
  const mounted = ParshaPicker(generator, {
    calendarSettings: { israel: false },
    onCalendarSettingsChange,
    navigate,
    getActions,
    animateOnOpen,
    requestClose,
  })
  mountedPickers.push(mounted)
  document.body.appendChild(mounted.node)
  mounted.onMount()
  return mounted.node
}
