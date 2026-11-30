import type { ReaderPagePresentation } from '../reader-presentation.ts'
import { COMPACT_READER_MAX_WIDTH, WIDE_READER_QUERY, readerLayoutViewport } from '../adaptive/reader-viewport.ts'
import { verseStartWordIndex } from '../reading/aliyah-token-sequence.ts'
import { findReadingVerseStartWord } from '../reader/reading-verse-target.ts'
import { compareRefs, containsRef } from '../calendar-model/ref-utils.ts'
import type { Ref } from '../ref.ts'
import type { LeiningRun } from '../calendar-model/model-types.ts'
import type { AliyahLabel } from '../view-model/aliyah-labeller.ts'
import { applyAnnotationMode } from './annotation-rendering.ts'
import { seaShirahGeometry, seaShirahLayout, type SeaShirahMeasurements } from './sea-shirah-layout.ts'
import { matchShirahSamples } from './match-shirah-source.ts'

const visibleWords = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll<HTMLElement>(selector)].filter(
    (word) => !word.hidden && word.getClientRects().length > 0,
  )

const readingMaqafSpaces = new WeakMap<HTMLElement, Map<Node, string>>()
const READING_ALIYAH_ROW_CLASS = 'reader-aliyah-row-space'
const READING_ALIYAH_SPAN_CLASS = 'reader-aliyah-span'
const OUTSIDE_READING_CLASS = 'mod-outside-reading'
/** Clear space kept on each side of a pasuk label that is scaled to fit its rail. */
const READING_VERSE_LABEL_INSET_PX = 3
/** The row reserved above an aliyah's first word for its badge, keyed by badge. */
const readingAliyahRows = new WeakMap<HTMLElement, HTMLElement>()
const readingAliyahBadgeLabels = new WeakMap<HTMLElement, AliyahLabel>()
/** Start badges of aliyot that share pesukim with another aliyah of their run and end at a different pasuk. */
const overlappingReadingAliyahBadges = new WeakSet<HTMLElement>()
/** The label that placed each row, which says the pasuk the row sits above. */
const readingAliyahRowLabels = new WeakMap<HTMLElement, AliyahLabel>()
const currentReadingAliyah = new WeakMap<HTMLElement, CurrentReadingAliyah>()
/** The aliyah whose header the pointer is over. Its span replaces the current aliyah's meanwhile. */
const hoveredReadingAliyah = new WeakMap<HTMLElement, CurrentReadingAliyah>()

function setLayoutStyle(element: HTMLElement, property: string, value: string) {
  if (element.style.getPropertyValue(property) !== value) {
    element.style.setProperty(property, value)
  }
}

function removeLayoutStyle(element: HTMLElement, property: string) {
  if (element.style.getPropertyValue(property)) element.style.removeProperty(property)
}

function setLayoutClass(element: HTMLElement, className: string, present: boolean) {
  if (element.classList.contains(className) !== present) element.classList.toggle(className, present)
}

function joinReadingMaqafBoundaries(book: HTMLElement, sides: ReaderPagePresentation['sides']) {
  const previousSpaces = readingMaqafSpaces.get(book)
  const spaces = new Map<Node, string>()
  const boundaryWords = new Set<HTMLElement>()
  // Consecutive tokens that Reading displays as one maqaf phrase.
  const joinedGroups: HTMLElement[][] = []

  const surfaces = sides === 'one'
    ? [book]
    : [...book.querySelectorAll<HTMLElement>('.reader-reading-page-side')]
  for (const surface of surfaces) {
    const words = [...surface.querySelectorAll<HTMLElement>('.word:not([hidden])')]
    const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT)
    for (let index = 0; index < words.length - 1; index++) {
      const word = words[index]
      if (!word.textContent?.trimEnd().endsWith('\u05be')) continue
      const next = words[index + 1]
      const sourcePage = word.closest('.tikkun-page')
      const nextPage = next.closest('.tikkun-page')
      if (sourcePage !== nextPage && (
        sourcePage?.nextElementSibling !== nextPage ||
        Number(next.dataset.pageNumber) !== Number(word.dataset.pageNumber) + 1
      )) continue
      if (sides === 'two') {
        boundaryWords.add(word)
        boundaryWords.add(next)
      }
      if (word.dataset.tokenKey && next.dataset.tokenKey) {
        const group = joinedGroups.at(-1)
        if (group?.at(-1) === word) group.push(next)
        else joinedGroups.push([word, next])
      }

      // Physical source rows may end mid-phrase. Join only their intervening
      // whitespace, leaving word elements and audio token identities intact.
      walker.currentNode = word
      let node: Node | null
      while ((node = walker.nextNode()) && !next.contains(node)) {
        if (node.parentElement?.closest('.word, .line-gutter, .tikkun-page-number')) continue
        const original = previousSpaces?.get(node) ?? node.nodeValue
        if (!original || original.trim()) continue
        spaces.set(node, original)
      }
    }
  }
  for (const [node, original] of previousSpaces ?? []) {
    if (!spaces.has(node) && node.nodeValue !== original) node.nodeValue = original
  }
  for (const node of spaces.keys()) {
    if (node.nodeValue !== '\u2060') node.nodeValue = '\u2060'
  }
  for (const word of book.querySelectorAll<HTMLElement>('.mod-maqaf-boundary')) {
    if (!boundaryWords.has(word)) word.classList.remove('mod-maqaf-boundary')
  }
  for (const word of boundaryWords) {
    if (!word.classList.contains('mod-maqaf-boundary')) word.classList.add('mod-maqaf-boundary')
  }
  // The highlight lights a joined phrase as one unit, so every member lists
  // the whole group's token keys and which of its sides meet a neighbor.
  const joinedWords = new Map<HTMLElement, { group: string; lead: boolean; tail: boolean }>()
  for (const group of joinedGroups) {
    const keys = group.map((word) => word.dataset.tokenKey).join(' ')
    group.forEach((word, index) => {
      joinedWords.set(word, { group: keys, lead: index < group.length - 1, tail: index > 0 })
    })
  }
  for (const word of book.querySelectorAll<HTMLElement>('[data-maqaf-group]')) {
    if (joinedWords.has(word)) continue
    delete word.dataset.maqafGroup
    setLayoutClass(word, 'mod-maqaf-join-lead', false)
    setLayoutClass(word, 'mod-maqaf-join-tail', false)
  }
  for (const [word, { group, lead, tail }] of joinedWords) {
    if (word.dataset.maqafGroup !== group) word.dataset.maqafGroup = group
    setLayoutClass(word, 'mod-maqaf-join-lead', lead)
    setLayoutClass(word, 'mod-maqaf-join-tail', tail)
  }
  readingMaqafSpaces.set(book, spaces)
}

function clearPairedWordWidths(page: HTMLElement, retainedWords?: ReadonlySet<HTMLElement>) {
  page
    .querySelectorAll<HTMLElement>('.word[data-token-key]')
    .forEach((word) => {
      if (retainedWords?.has(word)) return
      removeLayoutStyle(word, '--reader-paired-word-width')
      removeLayoutStyle(word, '--reader-paired-word-spacing')
    })
}

type ShirahWidths = {
  half: number
  gap: number
  trailingSpace: number
  sea: SeaShirahMeasurements
  pageFirstSpanWidths: Map<number, number>
}
// Keep the song's measured tracks when a neighboring physical page is evicted.
const shirahWidths = new WeakMap<HTMLElement, Map<string, ShirahWidths>>()
type MatchLineWidth = { width: number; fixedInsets: number }
const matchLineWidths = new WeakMap<HTMLElement, { font: string; widths: MatchLineWidth[] }>()

export function readerPageFont(page: HTMLElement) {
  const style = getComputedStyle(page)
  // Forced-colors mode can leave the computed font shorthand empty. Read the
  // actual typeface metrics explicitly instead of caching a fallback font.
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize}/${style.lineHeight} ${style.fontFamily}`
}

/** With joinFragments, a row's pieces are measured side by side with 1em between them, as a phone lays out the song's rows. */
function measureOrdinaryMatchLines(page: HTMLElement, rows = 'tr:not([data-shirah-kind])', joinFragments = false) {
  const flows = [...page.querySelectorAll<HTMLElement>(
    `${rows} [data-reader-canonical="true"] .reader-text-flow`,
  )]
  if (!flows.length) return []
  const font = readerPageFont(page)
  const cached = matchLineWidths.get(flows[0])
  if (cached?.font === font && document.fonts.check(font, 'אשר')) return cached.widths

  const probe = document.createElement('div')
  probe.className = 'match-shirah-measure'
  probe.style.font = font
  probe.setAttribute('aria-hidden', 'true')
  // Samples must be independent of the live column's constrained width.
  const samples = flows.map((flow) => flow.cloneNode(true) as HTMLElement)
  probe.append(...samples)
  document.body.append(probe)
  const em = Number.parseFloat(getComputedStyle(probe).fontSize)
  const widths: MatchLineWidth[] = []
  for (const annotations of [true, false]) {
    applyAnnotationMode(probe, annotations)
    for (const flow of samples) {
      // Kri/ktiv badges retain rem padding and pixel borders when the glyphs
      // get smaller. Those insets cannot be multiplied by the text-fit scale.
      const fixedInsets = [...flow.querySelectorAll<HTMLElement>('.ktiv-kri:not([hidden])')].reduce((sum, word) => {
        const style = getComputedStyle(word)
        return sum + Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight)
          + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.borderRightWidth)
      }, 0)
      const width = joinFragments
        ? [...flow.querySelectorAll<HTMLElement>('.fragment')].reduce((sum, fragment, index) => sum + fragment.getBoundingClientRect().width + (index ? em : 0), 0)
        : flow.getBoundingClientRect().width
      widths.push({ width, fixedInsets })
    }
  }
  probe.remove()
  if (document.fonts.check(font, 'אשר')) {
    matchLineWidths.set(flows[0], { font, widths })
  }
  return widths
}

function sizeOrdinaryMatchLines(page: HTMLElement, sides: ReaderPagePresentation['sides']) {
  if (sides === 'one' && !window.matchMedia(WIDE_READER_QUERY).matches) {
    shrinkNarrowMatchText(page)
    return
  }
  const row = page.querySelector<HTMLElement>('tr:not([data-shirah-kind])')
  const book = page.closest<HTMLElement>('.tikkun-book')
  const table = page.querySelector('table')
  if (!row || !book || !table || book.clientWidth === 0) return

  const measured = measureOrdinaryMatchLines(page)
  const required = Math.max(...measured.map((line) => line.width)) + 2
  const content = row.querySelector<HTMLElement>('.line-content')!
  const original = content.getBoundingClientRect()
  const divider = sides === 'two' ? 1 + 2 * Number.parseFloat(getComputedStyle(content).columnGap) : 0
  const copies = sides === 'two' ? 2 : 1
  const desired = copies * required + divider
  if (desired <= original.width) return

  const bookRect = book.getBoundingClientRect()
  const tracks = getComputedStyle(row.querySelector('.line')!).gridTemplateColumns.split(' ').map(Number.parseFloat)
  const gutter = tracks[2] + tracks[3]
  const edge = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  const center = (original.left + original.right) / 2
  const available = sides === 'two'
    ? 2 * Math.min(center - bookRect.left - edge, bookRect.right - gutter - edge - center)
    : bookRect.width - gutter - 2 * edge
  const width = Math.max(original.width, Math.min(desired, available))
  const right = sides === 'two' ? center + width / 2 : Math.min(center + width / 2, bookRect.right - gutter - edge)

  // Borrow unused margins first. Freeze the original table measure so fitting
  // its contents cannot feed back into the next intrinsic-width calculation.
  table.style.width = getComputedStyle(table).width
  page.classList.add('mod-match-fitted')
  page.style.setProperty('--match-ordinary-inline-size', `${width}px`)
  page.style.setProperty('--match-ordinary-inline-offset', `${right - original.right}px`)
  const sideWidth = (width - divider) / copies
  const scale = Math.min(1, ...measured.map((line) =>
    (sideWidth - line.fixedInsets) / (line.width - line.fixedInsets + 2),
  ))
  page.style.setProperty('--match-text-scale', `${scale}em`)
}

/**
 * A phone has no margins to borrow, so a column whose longest row is wider than
 * the screen gets text just small enough for that row, where its rows used to
 * wrap. Columns that already fit keep their size. The Song of the Sea is sized
 * on its own, as on wider screens, with one size across the pages it spans.
 */
function shrinkNarrowMatchText(page: HTMLElement) {
  const scale = narrowMatchTextScale(page, 'tr:not([data-shirah-kind])')
  if (scale < 1) {
    page.style.setProperty('--match-text-scale', `${scale}em`)
    page.style.setProperty('--match-line-scale', String(scale))
  }
  const song = 'tr[data-shirah-kind="sea"]'
  const book = page.closest<HTMLElement>('.tikkun-book')
  if (!book || !page.querySelector(song)) return
  const songPages = [...new Set([...book.querySelectorAll<HTMLElement>(song)].map((row) => row.closest<HTMLElement>('.tikkun-page')!))]
  const songScale = Math.min(...songPages.map((member) => narrowMatchTextScale(member, song, true)))
  if (songScale < 1) songPages.forEach((member) => {
    member.style.setProperty('--match-shirah-text-scale', `${songScale}em`)
    member.style.setProperty('--match-shirah-line-scale', String(songScale))
  })
}

function narrowMatchTextScale(page: HTMLElement, rows: string, joinFragments = false) {
  const content = page.querySelector<HTMLElement>(`${rows} .line-content`)
  if (!content || content.clientWidth === 0) return 1
  const width = content.getBoundingClientRect().width
  return Math.min(1, ...measureOrdinaryMatchLines(page, rows, joinFragments).map((line) =>
    (width - line.fixedInsets) / (line.width - line.fixedInsets + 2),
  ))
}

function clearMatchSongFrame(page: HTMLElement) {
  if (page.classList.contains('mod-match-song-frame')) page.classList.remove('mod-match-song-frame')
  for (const property of ['inline-size', 'inline-offset', 'gutter-inline-offset', 'ordinary-flow-size', 'shirah-flow-size']) {
    removeLayoutStyle(page, `--match-page-${property}`)
  }
}

function alignMatchSongFrame(page: HTMLElement, sides: ReaderPagePresentation['sides']) {
  if (sides === 'one' && !window.matchMedia(WIDE_READER_QUERY).matches) return
  const ordinary = page.querySelector<HTMLElement>('tr:not([data-shirah-kind]) .line-content')
  const song = page.querySelector<HTMLElement>('tr[data-shirah-kind] .line-content')
  const book = page.closest('.tikkun-book')
  if (!ordinary || !song || !book) return

  const ordinaryRect = ordinary.getBoundingClientRect()
  const songRect = song.getBoundingClientRect()
  const frame = ordinaryRect.width > songRect.width ? ordinaryRect : songRect
  const transform = getComputedStyle(song).transform
  const originalRight = songRect.right - (transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m41)
  const table = page.querySelector('table')!
  table.style.width = getComputedStyle(table).width
  // Keep both existing text measures and row pitches. Only their shared page
  // frame changes; each mirrored flow centers inside its own side of it.
  page.style.setProperty('--match-page-ordinary-flow-size', `${ordinary.querySelector('.reader-text-flow')!.getBoundingClientRect().width}px`)
  page.style.setProperty('--match-page-shirah-flow-size', `${song.querySelector('.reader-text-flow')!.getBoundingClientRect().width}px`)
  page.style.setProperty('--match-page-inline-size', `${frame.width}px`)
  page.style.setProperty('--match-page-inline-offset', `${frame.right - originalRight}px`)
  page.classList.add('mod-match-song-frame')
  // A wider ordinary-text frame must not push the song's verse labels offscreen.
  const bookRight = book.getBoundingClientRect().right
  const labels = [...page.querySelectorAll<HTMLElement>('.location-indicator.mod-verses')]
  const overhang = Math.max(0, ...labels.map((label) => label.getBoundingClientRect().right - bookRight + 1))
  page.style.setProperty('--match-page-gutter-inline-offset', `${frame.right - originalRight - overhang}px`)
}

function sizeMatchShirah(
  page: HTMLElement,
  sides: ReaderPagePresentation['sides'],
) {
  const book = page.closest<HTMLElement>('.tikkun-book')
  if (!book || book.clientWidth === 0) return
  const kind = page.querySelector<HTMLElement>('tr[data-shirah-kind]')?.dataset
    .shirahKind
  if (kind !== 'sea' && kind !== 'haazinu') return
  if (
    kind !== 'haazinu' &&
    sides === 'one' && !window.matchMedia(WIDE_READER_QUERY).matches
  ) return

  const rows = [
    ...book.querySelectorAll<HTMLElement>(`tr[data-shirah-kind="${kind}"]`),
  ]
  const pages = [
    ...new Set(rows.map((row) => row.closest<HTMLElement>('.tikkun-page')!)),
  ]
  for (const member of pages) {
    clearMatchSongFrame(member)
    member.style.removeProperty('--match-shirah-inline-size')
    member.style.removeProperty('--match-shirah-inline-offset')
    member.style.removeProperty('--match-shirah-text-scale')
    member.style.removeProperty('--match-shirah-line-scale')
    member.style.removeProperty('--match-haazinu-gap')
  }

  const font = readerPageFont(page)
  const cache = shirahWidths.get(book) ?? new Map<string, ShirahWidths>()
  shirahWidths.set(book, cache)
  const key = `${kind}:${font}`
  const widths = cache.get(key) ?? {
    half: 0,
    gap: 0,
    trailingSpace: 0,
    sea: {},
    pageFirstSpanWidths: new Map<number, number>(),
  }
  const probe = document.createElement('div')
  probe.className = 'match-shirah-measure'
  probe.style.font = font
  probe.setAttribute('aria-hidden', 'true')
  const gapSample = document.createElement('span')
  gapSample.className = 'fragment'
  gapSample.textContent = 'אשר אשר אשר'
  const spaceSample = document.createElement('span')
  spaceSample.textContent = '\u00a0'
  probe.append(gapSample, spaceSample)
  const samples = widths.gap ? [] : matchShirahSamples(kind).map(({ pageNumber, lineIndex, markup }) => {
    const source = document.createElement('div')
    source.innerHTML = markup
    const fragments = [...source.querySelectorAll<HTMLElement>('.fragment')]
    probe.append(...fragments)
    return { pageNumber, seaLayout: seaShirahLayout(pageNumber, lineIndex), fragments }
  })
  if (samples.length || !widths.gap) document.body.append(probe)
  if (!widths.gap) {
    widths.gap = gapSample.getBoundingClientRect().width
    // The original justification pseudo-element retained one trailing space.
    widths.trailingSpace = spaceSample.getBoundingClientRect().width
  }
  // Measure both existing forms at natural width, before justification stretches spaces.
  for (const annotations of [true, false]) {
    applyAnnotationMode(probe, annotations)
    for (const { pageNumber, seaLayout, fragments } of samples) {
      const measured = fragments.map(
        (fragment) => fragment.getBoundingClientRect().width,
      )
      if (seaLayout) {
        const trackWidths = widths.sea[seaLayout.pattern] ?? []
        measured.forEach((width, index) => {
          trackWidths[index] = Math.max(trackWidths[index] ?? 0, width + 1)
        })
        widths.sea[seaLayout.pattern] = trackWidths
      } else {
        widths.half = Math.max(widths.half, ...measured)
        widths.pageFirstSpanWidths.set(pageNumber, Math.max(
          widths.pageFirstSpanWidths.get(pageNumber) ?? 0,
          measured[0],
        ))
      }
    }
  }
  probe.remove()
  if (document.fonts.check(font, 'אשר')) cache.set(key, widths)

  const sea = kind === 'sea' ? seaShirahGeometry(widths.sea, widths.gap) : null
  if (sea) {
    const fontSize = Number.parseFloat(getComputedStyle(page).fontSize)
    pages.forEach((member) => {
      member.style.setProperty('--match-sea-outer', `${sea.outer / fontSize}em`)
      member.style.setProperty('--match-sea-middle', `${sea.middle / fontSize}em`)
      member.style.setProperty('--match-sea-half', `${sea.half / fontSize}em`)
      member.style.setProperty('--match-sea-extended-left', `${sea.extendedLeft / fontSize}em`)
      member.style.setProperty('--match-sea-penultimate-right', `${sea.penultimateRight / fontSize}em`)
      member.style.setProperty('--match-sea-gap', `${widths.gap / fontSize}em`)
    })
  }

  if (kind === 'haazinu' && sides === 'one') {
    pages.forEach((member) => member.style.setProperty(
      '--match-haazinu-page-first-span-width',
      `${(widths.pageFirstSpanWidths.get(Number(member.querySelector('table')?.dataset.pageNumber)) ?? 0) + widths.trailingSpace}px`,
    ))
  }

  const contentRects = pages.map((member) =>
    member
      .querySelector<HTMLElement>(
        `tr[data-shirah-kind="${kind}"] .line-content`,
      )!
      .getBoundingClientRect(),
  )
  const gapOwner = rows[0].querySelector<HTMLElement>(
    kind === 'haazinu' ? '.reader-text-flow' : '.column',
  )!
  const gap =
    kind === 'haazinu'
      ? widths.gap
      : Number.parseFloat(getComputedStyle(gapOwner).columnGap)
  const bookRect = book.getBoundingClientRect()
  const safeEdge = Number.parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  )
  const required = sea?.required ?? 2 * widths.half + gap
  // Haazinu has aliyah starts across both pages. Reserve its rail even when
  // the page carrying a label is not mounted; UI font loading is irrelevant.
  const hasAliyahLabels = kind === 'haazinu' || rows.some((row) =>
    row.querySelector('.line-gutter.mod-aliyot')?.textContent?.trim(),
  )
  const line = rows[0].querySelector<HTMLElement>('.line')!
  const gutterColumns = getComputedStyle(line)
    .gridTemplateColumns.split(' ')
    .map(Number.parseFloat)
  const showAliyahLabels =
    hasAliyahLabels && (gutterColumns[3] ?? 0) > 0
  let gutterWidth =
    gutterColumns[2] + (showAliyahLabels ? gutterColumns[3] : 0)
  if (kind === 'haazinu' || sides === 'two') {
    // Verse ranges use the UI font and can exceed their nominal Torah-font
    // track. Include that overhang, also used by compact One Side's verse rail.
    gutterWidth = Math.max(
      gutterWidth,
      ...rows.map((row) => {
        const label = row.querySelector<HTMLElement>(
          '.location-indicator.mod-verses',
        )
        const content = row.querySelector<HTMLElement>('.line-content')!
        return label
          ? label.getBoundingClientRect().right - content.getBoundingClientRect().right
          : 0
      }),
    )
    const copies = sides === 'two' ? 2 : 1
    const content = rows[0].querySelector<HTMLElement>('.line-content')!
    const dividerWidth =
      sides === 'two'
        ? 1 + 2 * Number.parseFloat(getComputedStyle(content).columnGap)
        : 0
    const naturalWidth = copies * (required + 2)
    const desiredWidth = Math.ceil(naturalWidth + dividerWidth)
    const edge = Math.min(
      safeEdge,
      Math.max(2, (bookRect.width - gutterWidth - desiredWidth) / 2),
    )
    // Keep the paired layout centered on the existing continuous divider.
    const center =
      sides === 'two'
        ? (contentRects[0].left + contentRects[0].right) / 2
        : (bookRect.left + bookRect.right) / 2
    const availableWidth =
      sides === 'two'
        ? 2 * Math.min(
            center - bookRect.left - edge,
            bookRect.right - gutterWidth - edge - center,
          )
        : bookRect.width - gutterWidth - 2 * edge
    const scale = Math.min(
      1,
      (availableWidth - dividerWidth) / naturalWidth,
    )
    const width = sides === 'two'
      ? naturalWidth * scale + dividerWidth
      : Math.min(desiredWidth, availableWidth)
    const right =
      sides === 'two'
        ? center + width / 2
        : Math.min(center + width / 2, bookRect.right - gutterWidth - edge)
    const fontSize = Number.parseFloat(getComputedStyle(page).fontSize)
    pages.forEach((member, index) => {
      member.style.setProperty('--match-shirah-inline-size', `${width}px`)
      member.style.setProperty(
        '--match-shirah-inline-offset',
        `${right - contentRects[index].right}px`,
      )
      // Only glyphs and horizontal geometry fit; the existing row pitch is inherited.
      member.style.setProperty('--match-shirah-text-scale', `${scale}em`)
      member.style.setProperty('--match-haazinu-gap', `${gap / fontSize}em`)
      member.style.setProperty(
        '--match-shirah-aliyah-display',
        showAliyahLabels ? 'flex' : 'none',
      )
    })
    return pages
  }
  const desiredWidth = Math.ceil(required + 1)
  // Keep the song clear of the reader's left overlay scrollbar. On tight
  // widths, borrow the outer right margin before intruding into that rail.
  const leftEdge = safeEdge
  const rightEdge = Math.min(
    safeEdge,
    Math.max(2, bookRect.width - gutterWidth - leftEdge - desiredWidth),
  )
  const width = Math.min(
    desiredWidth,
    bookRect.width - gutterWidth - leftEdge - rightEdge,
  )
  const right = Math.min(
    (bookRect.left + bookRect.right + width) / 2,
    bookRect.right - gutterWidth - rightEdge,
  )

  pages.forEach((member, index) => {
    member.style.setProperty('--match-shirah-inline-size', `${width}px`)
    member.style.setProperty('--match-shirah-text-scale', `${Math.min(1, width / desiredWidth)}em`)
    member.style.setProperty(
      '--match-shirah-inline-offset',
      `${right - contentRects[index].right}px`,
    )
    member.style.setProperty(
      '--match-shirah-aliyah-display',
      hasAliyahLabels ? 'flex' : 'none',
    )
  })
  return pages
}

function measureReadingWordWidths(page: HTMLElement) {
  const torahWordsByToken = new Map<string, HTMLElement>()
  const updates: { torah: HTMLElement; tikkun: HTMLElement; width: string; torahSpacing: string; tikkunSpacing: string }[] = []

  for (const word of visibleWords(
    page,
    '.reader-reading-page-side.mod-torah .word[data-token-key]',
  )) {
    const tokenKey = word.dataset.tokenKey
    if (tokenKey) torahWordsByToken.set(tokenKey, word)
  }

  for (const tikkunWord of visibleWords(
    page,
    '.reader-reading-page-side.mod-tikkun .word[data-token-key]',
  )) {
    const tokenKey = tikkunWord.dataset.tokenKey
    const torahWord = tokenKey ? torahWordsByToken.get(tokenKey) : undefined
    if (!torahWord) continue

    const tikkunFontSize = Number.parseFloat(
      getComputedStyle(tikkunWord).fontSize,
    )
    const torahFontSize = Number.parseFloat(
      getComputedStyle(torahWord).fontSize,
    )
    const fontSize = Math.max(tikkunFontSize, torahFontSize)
    if (!Number.isFinite(fontSize) || fontSize <= 0) continue

    const tikkunWidth = tikkunWord.getBoundingClientRect().width
    const torahWidth = torahWord.getBoundingClientRect().width
    const pairedWidth = Math.max(tikkunWidth, torahWidth)
    const value = `${(pairedWidth / fontSize).toFixed(4)}em`
    updates.push({
      torah: torahWord, tikkun: tikkunWord, width: value,
      torahSpacing: `${((pairedWidth - torahWidth) / fontSize).toFixed(4)}em`,
      tikkunSpacing: `${((pairedWidth - tikkunWidth) / fontSize).toFixed(4)}em`,
    })
  }
  return updates
}

function measureReadingPageWordWidths(pages: readonly HTMLElement[]) {
  // Override only pairing constraints; retain the natural padding and borders.
  try {
    for (const page of pages) page.classList.add('mod-measuring-paired-words')
    return pages.flatMap(measureReadingWordWidths)
  } finally {
    for (const page of pages) page.classList.remove('mod-measuring-paired-words')
  }
}

type ReadingGutterPosition = { gutter: HTMLElement; top: string; labelFit?: string; rowOffset?: string }
type ReadingAliyahBadge = {
  badge: HTMLElement
  /** First visible word of the pasuk the badge's label sits at. */
  anchor: HTMLElement
  label: AliyahLabel
  /** The aliyah starts while the one read before it is still running, as maftir does inside the seventh. */
  startsInsidePrevious: boolean
}
type CurrentReadingAliyah = { runId: string; aliyahIndex: number | string }

/** Gutter top that centers `gutter` on its pasuk's first word, relative to `originTop`. */
function centeredGutterTop(word: HTMLElement, gutter: HTMLElement, originTop: number) {
  const wordRect = word.getBoundingClientRect()
  return wordRect.top - originTop + (wordRect.height - gutter.getBoundingClientRect().height) / 2
}

function startsInsidePreviousAliyah(label: AliyahLabel, run: Pick<LeiningRun, 'aliyot'> | null | undefined) {
  if (label.kind !== 'start' || !run) return false
  const previous = run.aliyot[run.aliyot.indexOf(label.aliyah) - 1]
  return Boolean(previous) &&
    compareRefs(label.aliyah.start, previous.start) >= 0 &&
    compareRefs(label.aliyah.start, previous.end) <= 0
}

/**
 * Another aliyah of the run reads some of the same pesukim and ends elsewhere, as on
 * Rosh Chodesh. Aliyot that end together, as maftir and the seventh do, both close at
 * the next header and do not count.
 */
function overlapsAnotherAliyah(label: AliyahLabel, run: Pick<LeiningRun, 'aliyot'> | null | undefined) {
  return Boolean(run?.aliyot.some((other) =>
    other !== label.aliyah &&
    compareRefs(other.end, label.aliyah.end) !== 0 &&
    compareRefs(other.start, label.aliyah.end) <= 0 &&
    compareRefs(other.end, label.aliyah.start) >= 0))
}

/** Each aliyah badge Reading shows on `page`, with the first visible word of the pasuk it sits at. */
function readingAliyahBadges(page: HTMLElement): ReadingAliyahBadge[] {
  const source = page.tikkunPage
  const book = page.closest<HTMLElement>('.tikkun-book')
  const view = page.ownerDocument.defaultView
  const root = page.ownerDocument.documentElement
  if (!source || !book || !view || readerLayoutViewport(view).width <= COMPACT_READER_MAX_WIDTH ||
    root.dataset.readerIsolated === 'true' && root.dataset.readerPhone === 'true') return []

  const badges: ReadingAliyahBadge[] = []
  for (const line of page.querySelectorAll<HTMLElement>('.mod-reading-line[data-class="line"]')) {
    const info = source.lines[Number(line.dataset.lineIndex)]
    if (!info) continue
    // The line renders one badge per label, in the same order.
    line.querySelectorAll<HTMLElement>('.line-gutter.mod-aliyot .aliyah-badge').forEach((badge, index) => {
      const label = info.labels[index]
      const anchor = label && findReadingVerseStartWord(book, line, label.verse)
      if (!label || !anchor) return
      readingAliyahBadgeLabels.set(badge, label)
      if (overlapsAnotherAliyah(label, info.run)) overlappingReadingAliyahBadges.add(badge)
      else overlappingReadingAliyahBadges.delete(badge)
      badges.push({ badge, anchor, label, startsInsidePrevious: startsInsidePreviousAliyah(label, info.run) })
    })
  }
  return badges
}

/**
 * One Side Reading gives aliyah badges rows of their own in the text. Aliyot
 * that start at the same pasuk share a row, and an end label gets a row under
 * the pasuk it closes. CSS gives the rows a height only where they are shown.
 */
function reserveReadingAliyahRows(badges: readonly ReadingAliyahBadge[]) {
  const startRows = new Map<HTMLElement, HTMLElement>()
  const rowBadges = new Map<HTMLElement, ReadingAliyahBadge[]>()
  // End rows go in first, so they sit above a start row at the same pasuk.
  const inRowOrder = [
    ...badges.filter(({ label }) => label.kind === 'end'),
    ...badges.filter(({ label }) => label.kind === 'start'),
  ]
  for (const entry of inRowOrder) {
    const isStart = entry.label.kind === 'start'
    let row = isStart ? startRows.get(entry.anchor) : undefined
    if (!row) {
      row = entry.anchor.ownerDocument.createElement('span')
      row.className = isStart ? READING_ALIYAH_ROW_CLASS : `${READING_ALIYAH_ROW_CLASS} mod-end`
      row.setAttribute('aria-hidden', 'true')
      entry.anchor.before(row)
      readingAliyahRowLabels.set(row, entry.label)
      rowBadges.set(row, [])
      if (isStart) startRows.set(entry.anchor, row)
    }
    readingAliyahRows.set(entry.badge, row)
    rowBadges.get(row)!.push(entry)
  }
  for (const sharing of rowBadges.values()) {
    // The row's line shows unless every aliyah on it starts inside the one before.
    const hidesLine = sharing.every(({ startsInsidePrevious }) => startsInsidePrevious)
    sharing.forEach(({ badge }, position) => {
      setLayoutClass(badge, 'mod-shares-row', sharing.length > 1)
      setLayoutClass(badge, 'mod-row-lead', position < sharing.length - 1)
      setLayoutClass(badge, 'mod-inside-previous', hidesLine)
    })
  }
}

function measureReadingAliyahBadges(
  page: HTMLElement,
  sides: ReaderPagePresentation['sides'],
  badges: readonly ReadingAliyahBadge[],
): ReadingGutterPosition[] {
  const book = page.closest<HTMLElement>('.tikkun-book')
  const view = page.ownerDocument.defaultView
  const container = sides === 'one' ? book : page.querySelector<HTMLElement>('.reader-reading-page')
  if (!badges.length || !book || !view || !container) return []
  const origin = container.getBoundingClientRect().top + container.clientTop - container.scrollTop
  const positions: ReadingGutterPosition[] = []
  const nextTopByToken = new Map<string, number>()
  const gap = Number.parseFloat(view.getComputedStyle(book).fontSize) * 0.45
  /** Inline space the earlier badges of each shared row already take. */
  const rowOffsets = new Map<HTMLElement, number>()

  for (const { badge, anchor } of badges) {
    const row = readingAliyahRows.get(badge)
    if (row?.offsetHeight) {
      const offset = rowOffsets.get(row) ?? 0
      positions.push({ gutter: badge, top: `${centeredGutterTop(row, badge, origin)}px`, rowOffset: `${offset}px` })
      rowOffsets.set(row, offset + badge.getBoundingClientRect().width)
      continue
    }
    const tokenKey = anchor.dataset.tokenKey!
    const height = badge.getBoundingClientRect().height
    const top = Math.max(centeredGutterTop(anchor, badge, origin), nextTopByToken.get(tokenKey) ?? -Infinity)
    positions.push({ gutter: badge, top: `${top}px` })
    nextTopByToken.set(tokenKey, top + height + gap)
  }
  return positions
}

/**
 * Records the aliyah the reader is in, the one the aliyah bar highlights, so
 * Reading can draw its rows distinctly, and its span where aliyot overlap.
 */
export function setCurrentReadingAliyah(book: HTMLElement, current: CurrentReadingAliyah | null) {
  const previous = currentReadingAliyah.get(book)
  if (previous?.runId === current?.runId && previous?.aliyahIndex === current?.aliyahIndex) return
  if (current) currentReadingAliyah.set(book, current)
  else currentReadingAliyah.delete(book)
  showCurrentReadingAliyah(book)
}

/**
 * While the pointer rests on an aliyah's header or end row, Reading draws that
 * aliyah's span in place of the current aliyah's, whether or not it overlaps
 * another. This holds only in a column where some aliyah has a span of its own.
 */
export function trackReadingAliyahHover(book: HTMLElement, signal: AbortSignal) {
  const hover = (aliyah: CurrentReadingAliyah | null) => {
    const previous = hoveredReadingAliyah.get(book)
    if (previous?.runId === aliyah?.runId && previous?.aliyahIndex === aliyah?.aliyahIndex) return
    if (aliyah) hoveredReadingAliyah.set(book, aliyah)
    else hoveredReadingAliyah.delete(book)
    showCurrentReadingAliyah(book)
  }
  const badgeAt = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLElement>('.line-gutter.mod-aliyot .aliyah-badge') : null
  book.addEventListener('pointerover', (event) => {
    // A touch has no resting pointer, so its span would stay after the finger lifts.
    if (event.pointerType === 'touch') return
    const badge = badgeAt(event.target)
    const aliyahIndex = badge?.dataset.aliyahIndex ?? badge?.dataset.aliyahEndIndex
    const runId = badge?.dataset.runId
    hover(runId && aliyahIndex ? { runId, aliyahIndex } : null)
  }, { passive: true, signal })
  book.addEventListener('pointerleave', () => hover(null), { passive: true, signal })
}

function showCurrentReadingAliyah(book: HTMLElement) {
  for (const marked of book.querySelectorAll('.aliyah-badge.is-current')) marked.classList.remove('is-current')
  for (const span of book.querySelectorAll(`.${READING_ALIYAH_SPAN_CLASS}`)) span.remove()
  const current = currentReadingAliyah.get(book)
  const currentBadges = current && readingAliyahBadgePair(book, current)
  currentBadges?.start?.classList.add('is-current')
  currentBadges?.end?.classList.add('is-current')

  // Left alone, the span joins the current aliyah's start row to its own end row, and only
  // where another aliyah's header sits between them. Every other aliyah closes at the next header.
  type BadgePair = ReturnType<typeof readingAliyahBadgePair>
  const hasOwnSpan = ({ start, end }: BadgePair) => Boolean(
    start && overlappingReadingAliyahBadges.has(start) && end && readingAliyahRows.get(end)?.offsetHeight)
  let spanned = currentBadges && hasOwnSpan(currentBadges) ? currentBadges : null

  // A hovered aliyah takes the span where its column holds an aliyah with a span of
  // its own, whether or not that aliyah is the current one.
  const hovered = hoveredReadingAliyah.get(book)
  const hoveredBadges = hovered && readingAliyahBadgePair(book, hovered)
  if (hoveredBadges?.start) {
    const column = (badge: HTMLElement | null) => badge?.closest('.tikkun-page') ?? null
    const spanColumns = new Set<Element | null>()
    for (const badge of book.querySelectorAll<HTMLElement>('.aliyah-badge[data-aliyah-index]')) {
      const { runId, aliyahIndex } = badge.dataset
      if (!runId || !aliyahIndex || !overlappingReadingAliyahBadges.has(badge)) continue
      const pair = readingAliyahBadgePair(book, { runId, aliyahIndex })
      if (hasOwnSpan(pair)) spanColumns.add(column(pair.start)).add(column(pair.end))
    }
    spanColumns.delete(null)
    if ([hoveredBadges.start, hoveredBadges.end].some((badge) => spanColumns.has(column(badge)))) {
      spanned = hoveredBadges
    }
  }
  const start = spanned?.start
  const startRow = start && readingAliyahRows.get(start)
  const endRow = spanned?.end && readingAliyahRows.get(spanned.end)
  if (!start || !startRow?.offsetHeight) return

  const startRect = startRow.getBoundingClientRect()
  const top = startRect.top + startRect.height / 2
  const endRect = endRow?.offsetHeight ? endRow.getBoundingClientRect() : null
  const bottom = endRect ? endRect.top + endRect.height / 2 : readingAliyahTextBottom(book, start, startRow)
  if (bottom === null || bottom <= top) return

  const span = book.ownerDocument.createElement('span')
  span.className = READING_ALIYAH_SPAN_CLASS
  span.setAttribute('aria-hidden', 'true')
  const origin = book.getBoundingClientRect().top + book.clientTop - book.scrollTop
  span.style.top = `${top - origin}px`
  span.style.height = `${bottom - top}px`
  // Badges are positioned from this gutter, which covers the book.
  start.closest('.line-gutter.mod-aliyot')?.append(span)
}

/** The start badge of an aliyah and, where it has one, its end badge. */
function readingAliyahBadgePair(book: HTMLElement, aliyah: CurrentReadingAliyah) {
  const inRun = `.aliyah-badge[data-run-id="${CSS.escape(aliyah.runId)}"]`
  return {
    start: book.querySelector<HTMLElement>(`${inRun}[data-aliyah-index="${aliyah.aliyahIndex}"]`),
    end: book.querySelector<HTMLElement>(`${inRun}[data-aliyah-end-index="${aliyah.aliyahIndex}"]`),
  }
}

/**
 * Where an aliyah with no end row of its own stops: above the first row past its
 * last pasuk, or at the last word when that row is on a page not rendered yet.
 */
function readingAliyahTextBottom(book: HTMLElement, start: HTMLElement, startRow: HTMLElement) {
  const aliyah = readingAliyahBadgeLabels.get(start)?.aliyah
  if (!aliyah) return null
  const rows = [...book.querySelectorAll<HTMLElement>(`.${READING_ALIYAH_ROW_CLASS}`)]
  const closingRow = rows.slice(rows.indexOf(startRow) + 1).find((row) => {
    const label = readingAliyahRowLabels.get(row)
    return label && row.offsetHeight > 0 && compareRefs(label.verse, aliyah.end) > 0
  })
  if (closingRow) return closingRow.getBoundingClientRect().top - startRow.getBoundingClientRect().height / 2
  const words = book.querySelectorAll<HTMLElement>('[data-reader-canonical="true"] .word:not([hidden])')
  return words[words.length - 1]?.getBoundingClientRect().bottom ?? null
}

function measureTwoSidedReadingGutters(page: HTMLElement): ReadingGutterPosition[] {
  const positions: ReadingGutterPosition[] = []
  const readingPage = page.querySelector<HTMLElement>('.reader-reading-page')
  const book = page.closest<HTMLElement>('.tikkun-book')
  if (!readingPage || !book) return positions
  const pageRect = readingPage.getBoundingClientRect()

  for (const side of page.querySelectorAll<HTMLElement>(
    '.reader-reading-page-side',
  )) {
    const surfaceClass = side.classList.contains('mod-torah')
      ? 'mod-torah'
      : 'mod-tikkun'
    const allLines = [
      ...book.querySelectorAll<HTMLElement>(
        `.reader-reading-page-side.${surfaceClass} .mod-reading-line`,
      ),
    ]

    for (const line of side.querySelectorAll<HTMLElement>(
      '.mod-reading-line',
    )) {
      const gutters = line.querySelectorAll<HTMLElement>('.line-gutter.mod-verses')
      if (!gutters.length) continue

      const lineIndex = allLines.indexOf(line)
      const currentLineWords = visibleWords(line, '.word[data-token-key]')
      const previousLineWords =
        lineIndex > 0
          ? visibleWords(allLines[lineIndex - 1], '.word[data-token-key]')
          : []
      // One number per pasuk that begins on this Torah line, in order.
      gutters.forEach((gutter, verseOrdinal) => {
        const startWordIndex = verseStartWordIndex({ currentLineWords, previousLineWords, verseOrdinal })
        const anchorWord = currentLineWords[startWordIndex] ?? currentLineWords[0]
        if (!anchorWord) return
        positions.push({ gutter, top: `${centeredGutterTop(anchorWord, gutter, pageRect.top)}px` })
      })
    }
  }
  return positions
}

function measureOneSidedReadingGutters(page: HTMLElement): ReadingGutterPosition[] {
  const positions: ReadingGutterPosition[] = []
  const book = page.closest<HTMLElement>('.tikkun-book')
  if (!book) return positions
  const selection = page.tikkunPage?.wordSelection
  const canonicalWords = (line: HTMLElement) => selection
    ? [...line.querySelectorAll<HTMLElement>('.word[data-token-key][data-annotations-on-present="true"]')]
    : visibleWords(line, '[data-reader-canonical="true"] .word[data-token-key]')

  const bookRect = book.getBoundingClientRect()
  const allLines = [
    ...book.querySelectorAll<HTMLElement>(
      '.mod-reading-line[data-class="line"]',
    ),
  ]

  for (const line of page.querySelectorAll<HTMLElement>(
    '.mod-reading-line[data-class="line"]',
  )) {
    const gutters = line.querySelectorAll<HTMLElement>('.line-gutter.mod-verses')
    if (!gutters.length) continue

    const lineIndex = allLines.indexOf(line)
    const currentLineWords = canonicalWords(line)
    const previousLineWords =
      lineIndex > 0
        ? canonicalWords(allLines[lineIndex - 1])
        : []
    // One number per pasuk that begins on this Torah line, in order.
    gutters.forEach((gutter, verseOrdinal) => {
      const startWordIndex = verseStartWordIndex({ currentLineWords, previousLineWords, verseOrdinal })
      let anchorWord = currentLineWords[startWordIndex] ?? currentLineWords[0]
      if (selection && !book.classList.contains('mod-annotations-on') && anchorWord?.dataset.tokenKey) {
        const keys = selection.unannotatedKeysByAnnotated.get(anchorWord.dataset.tokenKey) ?? []
        const visible = keys.map(key => line.querySelector<HTMLElement>(`.word[data-token-key="${key}"]:not([hidden])`)).find(Boolean)
        if (visible) anchorWord = visible
      }
      if (!anchorWord) return

      // A label can still be wider than a narrow rail at a large text size.
      const label = gutter.querySelector<HTMLElement>('.location-indicator')
      const labelRoom = gutter.clientWidth - 2 * READING_VERSE_LABEL_INSET_PX
      const labelFit = label && labelRoom > 0 && label.offsetWidth > labelRoom
        ? (labelRoom / label.offsetWidth).toFixed(3)
        : undefined
      positions.push({
        gutter,
        top: `${centeredGutterTop(anchorWord, gutter, bookRect.top - book.scrollTop)}px`,
        labelFit,
      })
    })
  }
  return positions
}

/**
 * Reading has no gap between columns, so a column's number goes in the space
 * above the column's first line: the top margin of an aliyah row that opens the
 * column, or else the leading between the first line and the line above it.
 * The first column instead centers its number in the space under the toolbar,
 * which CSS works out from where the column's first line starts.
 */
function measureReadingColumnNumber(page: HTMLElement, sides: ReaderPagePresentation['sides']) {
  // One Side Reading runs its columns together inside the book; Two Sided Reading keeps each in a block.
  const container = sides === 'one'
    ? page.closest<HTMLElement>('.tikkun-book')
    : page.querySelector<HTMLElement>('.reader-reading-page')
  const number = page.querySelector<HTMLElement>('.tikkun-page-number')
  const view = page.ownerDocument.defaultView
  const word = [...page.querySelectorAll<HTMLElement>('[data-reader-canonical="true"] .word:not([hidden])')]
    .find((candidate) => candidate.getBoundingClientRect().height > 0)
  if (!container || !number || !view || !word) return []

  const origin = container.getBoundingClientRect().top + container.clientTop - container.scrollTop
  const row = [...page.querySelectorAll<HTMLElement>(`.${READING_ALIYAH_ROW_CLASS}`)].find((candidate) =>
    candidate.offsetHeight > 0 && candidate.compareDocumentPosition(word) & Node.DOCUMENT_POSITION_FOLLOWING)
  if (row) {
    const rowTop = row.getBoundingClientRect().top - origin
    const margin = Number.parseFloat(view.getComputedStyle(row).marginTop)
    return [{ number, top: `${rowTop - margin / 2}px`, contentTop: `${rowTop}px` }]
  }
  // Half the leading sits above the word's own box. The number centers itself on the line's top.
  const rect = word.getBoundingClientRect()
  const lineHeight = Number.parseFloat(view.getComputedStyle(word).lineHeight)
  const leading = Number.isFinite(lineHeight) ? Math.max(0, lineHeight - rect.height) : 0
  const lineTop = rect.top - leading / 2 - origin
  return [{ number, top: `${lineTop}px`, contentTop: `${lineTop}px` }]
}

/**
 * Reading shows whole Torah columns, so a dated reading also shows text that
 * none of its aliyot cover: before the first aliyah, after the last one, and
 * between aliyot where the reading skips. Those words are marked so they dim.
 */
function markTextOutsideReading(page: HTMLElement) {
  const source = page.tikkunPage
  const book = page.closest<HTMLElement>('.tikkun-book')
  // A single-aliyah view renders only that aliyah's words, and print keeps only the chosen range.
  if (!source || !book || source.wordSelection || book.classList.contains('print-book')) return
  const previous = page.previousElementSibling?.tikkunPage
  const previousLines = previous?.pageNumber === source.pageNumber - 1 ? previous.lines : []
  const runs = new Set([...previousLines, ...source.lines].flatMap((line) => line.run ? [line.run] : []))
  const isRead = (ref: Ref) => [...runs].some((run) => containsRef(run, ref))
  const verses = source.lines.flatMap((line) => line.verses)
  // The pasuk still running when the column opens. Without the column before it,
  // that is the pasuk before this column's first, or at a perek's start a pasuk
  // that is read only if no aliyah begins at the column's first pasuk.
  const opening = previousLines.findLast((line) => line.verses.length)?.verses.at(-1)
  const first = verses[0]
  const opensRead = opening ? isRead(opening)
    : !first ? false
    : first.v > 1 ? isRead({ ...first, v: first.v - 1 })
    : isRead(first) && ![...runs].some((run) => run.aliyot.some((aliyah) => compareRefs(aliyah.start, first) === 0))
  const marked = page.querySelectorAll(`.${OUTSIDE_READING_CLASS}`)
  if (opensRead && verses.every(isRead)) {
    for (const word of marked) word.classList.remove(OUTSIDE_READING_CLASS)
    return
  }

  const sides = new Map<Element | null, HTMLElement[]>()
  // Two Sided Reading mirrors every line on its Torah side.
  for (const line of page.querySelectorAll<HTMLElement>('.mod-reading-line[data-line-index]')) {
    const side = line.closest('.reader-reading-page-side')
    sides.set(side, [...(sides.get(side) ?? []), line])
  }
  for (const lines of sides.values()) {
    let read = opensRead
    for (const line of lines) {
      const info = source.lines[Number(line.dataset.lineIndex)]
      if (!info) continue
      const numbers = line.querySelectorAll<HTMLElement>('.line-gutter.mod-verses')
      if (numbers.length === info.verses.length) {
        numbers.forEach((number, ordinal) => setLayoutClass(number, OUTSIDE_READING_CLASS, !isRead(info.verses[ordinal])))
      }
      const starts = info.verses.flatMap((verse) => {
        const word = findReadingVerseStartWord(book, line, verse)
        return word ? [{ word, read: isRead(verse) }] : []
      })
      let next = 0
      for (const word of line.querySelectorAll<HTMLElement>('.word')) {
        while (next < starts.length && (starts[next].word === word ||
          starts[next].word.compareDocumentPosition(word) & Node.DOCUMENT_POSITION_FOLLOWING)) {
          read = starts[next].read
          next += 1
        }
        setLayoutClass(word, OUTSIDE_READING_CLASS, !read)
      }
      // A pasuk whose first word is not shown still decides what follows the line.
      if (info.verses.length) read = isRead(info.verses[info.verses.length - 1])
    }
  }
}

function clearReaderPageLayout(page: HTMLElement, presentation: ReaderPagePresentation) {
  if (presentation.layout !== 'reading') {
    for (const word of page.querySelectorAll(`.${OUTSIDE_READING_CLASS}`)) word.classList.remove(OUTSIDE_READING_CLASS)
  }
  clearMatchSongFrame(page)
  removeLayoutStyle(page, '--reading-shirah-inline-size')
  removeLayoutStyle(page, '--match-shirah-inline-expansion')
  removeLayoutStyle(page, '--match-shirah-inline-offset')
  removeLayoutStyle(page, '--match-shirah-inline-size')
  removeLayoutStyle(page, '--match-shirah-aliyah-display')
  removeLayoutStyle(page, '--match-shirah-text-scale')
  removeLayoutStyle(page, '--match-shirah-line-scale')
  removeLayoutStyle(page, '--match-text-scale')
  removeLayoutStyle(page, '--match-line-scale')
  removeLayoutStyle(page, '--match-haazinu-gap')
  removeLayoutStyle(page, '--match-ordinary-inline-size')
  removeLayoutStyle(page, '--match-ordinary-inline-offset')
  if (page.classList.contains('mod-match-fitted')) page.classList.remove('mod-match-fitted')
  const table = page.querySelector('table')
  if (table) removeLayoutStyle(table, 'width')
  for (const placed of page.querySelectorAll(`.${READING_ALIYAH_ROW_CLASS}, .${READING_ALIYAH_SPAN_CLASS}`)) placed.remove()
  if (presentation.layout !== 'reading' || presentation.sides !== 'one') {
    for (const badge of page.querySelectorAll<HTMLElement>('.aliyah-badge')) {
      badge.classList.remove('mod-shares-row', 'mod-row-lead', 'mod-inside-previous')
      removeLayoutStyle(badge, '--reading-aliyah-row-offset')
    }
  }

  if (presentation.layout !== 'reading' || presentation.sides !== 'two') {
    clearPairedWordWidths(page)
  }
}

/**
 * Match lets an aliyah label hang below its Torah row so a tall label does not
 * stretch the row. Where a label would reach the next one, the next one moves
 * down to sit under it.
 */
function spaceMatchAliyahLabels(page: HTMLElement) {
  const gutters = [...page.querySelectorAll<HTMLElement>('.line-gutter.mod-aliyot')]
    .filter((gutter) => gutter.querySelector('.aliyah-badge'))
  for (const gutter of gutters) removeLayoutStyle(gutter, '--match-aliyah-label-shift')
  const gap = Number.parseFloat(getComputedStyle(page.ownerDocument.documentElement).fontSize) * 0.45
  let previousBottom = Number.NEGATIVE_INFINITY
  for (const gutter of gutters) {
    const rects = [...gutter.querySelectorAll<HTMLElement>('.aliyah-badge')]
      .map((badge) => badge.getBoundingClientRect())
      .filter((rect) => rect.height > 0)
    if (!rects.length) continue
    const top = Math.min(...rects.map((rect) => rect.top))
    const bottom = Math.max(...rects.map((rect) => rect.bottom))
    const shift = Math.max(0, previousBottom + gap - top)
    if (shift > 0) setLayoutStyle(gutter, '--match-aliyah-label-shift', `${shift}px`)
    previousBottom = bottom + shift
  }
}

export function applyReaderPageLayouts(
  pages: readonly HTMLElement[],
  presentation: ReaderPagePresentation,
): void {
  if (presentation.layout === 'match') {
    for (const page of pages) {
      clearReaderPageLayout(page, presentation)
      const songPages = sizeMatchShirah(page, presentation.sides)
      // Ordinary lines fit independently of any shirah sharing their physical page.
      sizeOrdinaryMatchLines(page, presentation.sides)
      songPages?.forEach((member) => alignMatchSongFrame(member, presentation.sides))
      spaceMatchAliyahLabels(page)
    }
    return
  }

  const books = new Set<HTMLElement>()
  for (const page of pages) {
    clearReaderPageLayout(page, presentation)
    books.add(page.closest<HTMLElement>('.tikkun-book') ?? page)
  }
  for (const book of books) joinReadingMaqafBoundaries(book, presentation.sides)
  for (const page of pages) markTextOutsideReading(page)
  const aliyahBadgesByPage = new Map(pages.map(page => [page, readingAliyahBadges(page)]))
  if (presentation.sides === 'one') {
    // Offsets inside the book resolve against its width without scrollbars; its padding resolves with them.
    for (const book of books) {
      setLayoutStyle(book, '--reading-scrollbar-inline-size', `${book.offsetWidth - book.clientWidth}px`)
    }
    for (const badges of aliyahBadgesByPage.values()) reserveReadingAliyahRows(badges)
  }

  // Each measurement phase sees every page's final preceding writes.
  if (presentation.sides === 'two') {
    const widths = measureReadingPageWordWidths(pages)
    const pairedWords = new Set<HTMLElement>()
    for (const { torah, tikkun, width, torahSpacing, tikkunSpacing } of widths) {
      pairedWords.add(tikkun)
      pairedWords.add(torah)
      setLayoutStyle(tikkun, '--reader-paired-word-width', width)
      setLayoutStyle(torah, '--reader-paired-word-width', width)
      if (tikkun.classList.contains('mod-maqaf-boundary')) {
        setLayoutStyle(tikkun, '--reader-paired-word-spacing', tikkunSpacing)
        setLayoutStyle(torah, '--reader-paired-word-spacing', torahSpacing)
      } else {
        removeLayoutStyle(tikkun, '--reader-paired-word-spacing')
        removeLayoutStyle(torah, '--reader-paired-word-spacing')
      }
    }
    for (const page of pages) clearPairedWordWidths(page, pairedWords)
  }
  const gutters = pages.flatMap(presentation.sides === 'two'
    ? measureTwoSidedReadingGutters : measureOneSidedReadingGutters)
  const columnNumbers = pages.flatMap(page => measureReadingColumnNumber(page, presentation.sides))
  const aliyahBadges = pages.flatMap(page =>
    measureReadingAliyahBadges(page, presentation.sides, aliyahBadgesByPage.get(page) ?? []))
  for (const { gutter, top, labelFit } of gutters) {
    setLayoutStyle(gutter, '--reading-verse-gutter-top', top)
    if (labelFit) setLayoutStyle(gutter, '--reading-verse-label-fit', labelFit)
    else removeLayoutStyle(gutter, '--reading-verse-label-fit')
  }
  for (const { number, top, contentTop } of columnNumbers) {
    setLayoutStyle(number, '--reading-column-number-top', top)
    setLayoutStyle(number, '--reading-column-content-top', contentTop)
  }
  for (const { gutter, top, rowOffset } of aliyahBadges) {
    setLayoutStyle(gutter, '--reading-aliyah-gutter-top', top)
    setLayoutStyle(gutter, '--reading-aliyah-gutter-visibility', 'visible')
    if (rowOffset) setLayoutStyle(gutter, '--reading-aliyah-row-offset', rowOffset)
    else removeLayoutStyle(gutter, '--reading-aliyah-row-offset')
  }
  for (const book of books) showCurrentReadingAliyah(book)
}

export function applyReaderPageLayout(
  page: HTMLElement,
  presentation: ReaderPagePresentation,
): void {
  applyReaderPageLayouts([page], presentation)
}
