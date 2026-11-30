import { afterEach, expect, test, vi } from 'vitest'
import { page } from 'vitest/browser'
import { getReaderFocalPointClientY } from '../reader-scroll.ts'

let frame: HTMLIFrameElement | null = null
let savedStorage: Map<string, string> | null = null

afterEach(() => {
  frame?.remove()
  frame = null
  if (savedStorage) {
    localStorage.clear()
    for (const [key, value] of savedStorage) localStorage.setItem(key, value)
    savedStorage = null
  }
})

test.each<[number, 'match' | 'reading', 'one' | 'two']>([[390, 'match', 'one']])('changes aliyah once across the Vezot Haberacha page boundary at %ipx in %s / %s', async (width, readerTextLayout, readerSideMode) => {
  await page.viewport(1440, 1000)
  savedStorage = new Map(Object.entries(localStorage))
  localStorage.clear()
  localStorage.setItem('tikkun.reader-preferences', JSON.stringify({
    readerTextLayout, readerSideMode, readerShow: 'parsha',
  }))
  frame = document.createElement('iframe')
  frame.title = 'Aliyah scroll stability'
  frame.style.cssText = `display:block;width:${width}px;height:720px;border:0`
  frame.src = `/reader/?aliyah-scroll=${Date.now()}#/torah/parsha/vezot-haberacha/5-33-18`
  document.body.append(frame)
  const target = frame

  await vi.waitFor(() => {
    expect(target.contentDocument?.querySelector('[data-target-id="app-root"]')
      ?.getAttribute('data-reader-boot-state')).toBe('ready')
    expect(target.contentDocument?.querySelector('.aliyah-rail-button.is-active')
      ?.getAttribute('data-aliyah-index')).toBe('4')
  }, { timeout: 15_000, interval: 50 })

  const frameDocument = target.contentDocument!
  const view = target.contentWindow!
  const book = requiredElement(frameDocument, '.tikkun-book')
  const rail = requiredElement(frameDocument, '.aliyah-rail')
  const before = requiredElement(book, '[data-class="line"][data-page-number="244"][data-line-index="41"]')
  // Line 245:0 opens with the end of 33:17. Reading reflows by pasuk, so its
  // boundary is the first word of 33:18, where aliyah 4 begins.
  const after = readerTextLayout === 'reading'
    ? requiredElement(book, '[data-reader-canonical="true"] .word[data-token-key="245:0:1:0"]')
    : requiredElement(book, '[data-class="line"][data-page-number="245"][data-line-index="0"]')
  const settle = async () => {
    for (let count = 0; count < 3; count += 1) {
      await new Promise<void>(resolve => view.requestAnimationFrame(() => resolve()))
    }
  }
  await settle()
  const focal = getReaderFocalPointClientY(book)
  const beforeRect = readerTextLayout === 'reading' ? visibleWordBounds(before) : before.getBoundingClientRect()
  const afterRect = after.getBoundingClientRect()
  const above = Math.round(book.scrollTop + beforeRect.top + beforeRect.height / 2 - focal)
  const below = Math.round(book.scrollTop + afterRect.top + afterRect.height / 2 - focal)
  expect(below).toBeGreaterThan(above)

  const active = () => rail.querySelector<HTMLElement>('.is-active')?.dataset.aliyahIndex
  const transitions: Array<string | undefined> = []
  const record = () => {
    if (transitions.at(-1) !== active()) transitions.push(active())
  }
  const observer = new MutationObserver(record)
  observer.observe(rail, { subtree: true, attributes: true, attributeFilter: ['class'] })
  try {
    for (const [start, end, expected] of [
      [below, above, ['4', '3']],
      [above, below, ['3', '4']],
    ] as const) {
      book.scrollTop = start
      await settle()
      transitions.length = 0
      record()
      const step = Math.sign(end - start) * 4
      for (let position = start; step * position < step * end; position += step) {
        book.scrollTop = position
        await settle()
      }
      book.scrollTop = end
      await settle()
      expect(transitions).toEqual(expected)
    }
  } finally {
    observer.disconnect()
  }
}, 30_000)

function requiredElement(root: ParentNode, selector: string) {
  const element = root.querySelector<HTMLElement>(selector)
  if (!element) throw new Error(`Aliyah scroll test requires ${selector}`)
  return element
}

// Reading lines are inline, and WebKit stretches their bounding box to an empty
// fragment left by the absolutely positioned aliyah gutter. Measure the words.
function visibleWordBounds(line: HTMLElement) {
  const rects = [...line.querySelectorAll<HTMLElement>('.word:not([hidden])')]
    .map(word => word.getBoundingClientRect())
    .filter(rect => rect.width > 0 && rect.height > 0)
  if (!rects.length) throw new Error('Aliyah scroll test requires visible words in the boundary line')
  const top = Math.min(...rects.map(rect => rect.top))
  const bottom = Math.max(...rects.map(rect => rect.bottom))
  return { top, height: bottom - top }
}

test('keeps the first aliyah current at the top of a short reading until the reader scrolls', async () => {
  await page.viewport(1440, 1000)
  savedStorage = new Map(Object.entries(localStorage))
  localStorage.clear()
  localStorage.setItem('tikkun.reader-preferences', JSON.stringify({
    readerTextLayout: 'reading', readerSideMode: 'one', readerShow: 'parsha',
  }))
  frame = document.createElement('iframe')
  frame.title = 'Short reading top'
  frame.style.cssText = 'display:block;width:390px;height:900px;border:0'
  frame.src = `/reader/?short-reading=${Date.now()}#/run/2026-11-10:shacharis,main`
  document.body.append(frame)
  const target = frame
  const active = () => target.contentDocument
    ?.querySelector<HTMLElement>('.aliyah-rail-button.is-active')?.dataset.aliyahIndex
  const book = () => requiredElement(target.contentDocument!, '.tikkun-book')

  // Rosh Chodesh's second aliyah starts above the middle of the screen.
  await vi.waitFor(() => expect(active()).toBe('1'), { timeout: 15_000, interval: 50 })
  expect(book().scrollTop).toBe(0)
  book().scrollTop = 60
  await vi.waitFor(() => expect(active()).toBe('2'))
  book().scrollTop = 0
  await vi.waitFor(() => expect(active()).toBe('1'))

  // A link to a pasuk of the second aliyah also rests at the top and keeps that aliyah.
  target.contentWindow!.location.hash = '#/run/2026-11-10:shacharis,main/4-28-3'
  await vi.waitFor(() => expect(active()).toBe('2'), { timeout: 15_000, interval: 50 })
  expect(book().scrollTop).toBe(0)
}, 30_000)

test.each([[1280, true]] as const)('keeps parsha and service aliyot separate at %ipx (Israel: %s)', async (width, israel) => {
  await page.viewport(1440, 1000)
  savedStorage = new Map(Object.entries(localStorage))
  localStorage.clear()
  localStorage.setItem('tikkun.reader-preferences', JSON.stringify({ readerTextLayout: 'reading' }))
  localStorage.setItem('tikkun.calendar-settings', JSON.stringify({ israel }))
  frame = document.createElement('iframe')
  frame.title = 'Reading contexts'
  frame.style.cssText = `display:block;width:${width}px;height:720px;border:0`
  frame.src = `/reader/?reading-context=${Date.now()}#/torah/parsha/vezot-haberacha/5-33-27`
  document.body.append(frame)
  const target = frame
  const active = () => target.contentDocument?.querySelector<HTMLElement>('.aliyah-rail-button.is-active')
  const rail = () => Array.from(target.contentDocument?.querySelectorAll<HTMLElement>('.aliyah-rail-button') ?? [])
  await vi.waitFor(() => expect(active()?.dataset.aliyahIndex).toBe('6'), { timeout: 15_000 })
  expect(rail()).toHaveLength(7)
  rail().find(button => button.dataset.aliyahIndex === '7')!.click()
  await vi.waitFor(() => expect(active()?.dataset.aliyahIndex).toBe('7'))
  expect(active()?.title).toContain('שביעי')
  expect(active()?.dataset.runId).toBe('parsha:vezot-haberacha,main')

  const date = israel ? '2026-10-03' : '2026-10-04'
  target.contentWindow!.location.hash = `#/run/${date}:shacharis,main/5-33-27`
  await vi.waitFor(() => expect(active()?.dataset.runId).toBe(`${date}:shacharis,main`), { timeout: 15_000 })
  expect(rail()).toHaveLength(israel ? 9 : 8)
  expect(rail().find(button => button.dataset.aliyahIndex === (israel ? '7' : '6'))?.title).toContain('חתן תורה')
  const beresheet = rail().find(button => button.dataset.aliyahIndex === (israel ? '8' : '7'))!
  expect(beresheet.title).toContain('חתן בראשית')
  beresheet.click()
  await vi.waitFor(() => expect(active()?.dataset.runId).toBe(`${date}:shacharis,last-aliyah`), { timeout: 5_000 })
  expect(active()?.dataset.aliyahIndex).toBe(israel ? '8' : '7')
  expect(target.contentDocument?.querySelector('[data-target-id="parsha-title"]')?.textContent).toContain('שמחת תורה')
}, 30_000)
