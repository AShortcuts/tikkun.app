import type { LeiningRun } from '../calendar-model/model-types.ts'
import type { PlaybackAliyahIndex } from '../reading/aliyah-dom-target.ts'
import { aliyotInActiveOrder, parseAliyahIndex } from '../reading/aliyah-identity.ts'
import { findReadingVerseStartWord } from './reading-verse-target.ts'

const ALIYAH_PROGRESS_ANCHOR_SELECTOR =
  '[data-line-index][data-aliyah-starts]:not([data-reader-mirror])'
const ALIYAH_END_LABEL_SELECTOR =
  '[data-line-index]:not([data-reader-mirror]) .aliyah-badge[data-aliyah-end-index]'
const READING_ALIYAH_ROW_SELECTOR = '.reader-aliyah-row-space'

export type ReaderProgressAnchorInvalidation =
  | 'reader-model'
  | 'page-rendered'
  | 'page-evicted'
  | 'viewport-resized'
  | 'annotations'
  | 'text-layout'

export interface ReaderProgressAnchor {
  readonly line: HTMLElement | null
  readonly label: string
  readonly run: LeiningRun | null
  readonly aliyahIndex: PlaybackAliyahIndex | null
  readonly position: number
  /**
   * Where the aliyah stops, for an aliyah whose end is labelled because the
   * next aliyah's start does not close it. Progress through it runs to here.
   */
  readonly endPosition?: number | null
}

export interface ReaderProgressAnchorSelection {
  readonly index: number
  readonly current: ReaderProgressAnchor | null
  readonly next: ReaderProgressAnchor | null
}

export interface ReaderProgressAnchorSnapshot {
  readonly revision: number
  readonly anchors: readonly ReaderProgressAnchor[]
  at(position: number): ReaderProgressAnchorSelection
  /** The labelled end of an aliyah, including one that shares its start line with another. */
  endPositionFor(runId: string, aliyahIndex: PlaybackAliyahIndex): number | null
}

export interface ReaderProgressAnchorIndex {
  /**
   * Returns one immutable anchor snapshot. A clean read performs no DOM query or
   * geometry measurement; invalidations coalesce into the next lazy rebuild.
   */
  snapshot(): ReaderProgressAnchorSnapshot
  /** Resolves from a clean index without a full scan; a dirty index rebuilds first. */
  anchorForElement(element: HTMLElement): ReaderProgressAnchor | null
  invalidate(reason: ReaderProgressAnchorInvalidation): void
  destroy(): void
}

export function createReaderProgressAnchorIndex(
  root: HTMLElement,
  timing?: Performance,
): ReaderProgressAnchorIndex {
  let destroyed = false
  let dirty = true
  let revision = 0
  let cachedSnapshot: ReaderProgressAnchorSnapshot | null = null
  let anchorByLine = new Map<HTMLElement, ReaderProgressAnchor>()

  const assertActive = () => {
    if (destroyed) {
      throw new Error('Reader progress anchor index has been destroyed')
    }
  }

  const selectAt = (
    anchors: readonly ReaderProgressAnchor[],
    position: number,
  ): ReaderProgressAnchorSelection => {
    if (anchors.length === 0) {
      return Object.freeze({ index: -1, current: null, next: null })
    }

    let lower = 0
    let upper = anchors.length
    while (lower < upper) {
      const middle = lower + Math.floor((upper - lower) / 2)
      if (anchors[middle].position <= position) lower = middle + 1
      else upper = middle
    }

    const index = Math.max(0, lower - 1)
    return Object.freeze({
      index,
      current: anchors[index] ?? null,
      next: anchors[index + 1] ?? null,
    })
  }

  const getLineInfo = (line: HTMLElement) => {
    const pageNode = line.closest<HTMLElement>('.tikkun-page')
    if (!pageNode) return null
    return pageNode.tikkunPage?.lines[Number(line.dataset.lineIndex)] ?? null
  }

  const rebuild = () => {
    const startedAt = timing?.now()
    const rootRect = root.getBoundingClientRect()
    const lines = [
      ...root.querySelectorAll<HTMLElement>(ALIYAH_PROGRESS_ANCHOR_SELECTOR),
    ]
    const readingLayout = root.dataset.readerLayout === 'reading'
    const ends = new Map<string, number>()
    for (const badge of root.querySelectorAll<HTMLElement>(ALIYAH_END_LABEL_SELECTOR)) {
      const line = badge.closest<HTMLElement>('[data-line-index]')
      const { runId, aliyahEndIndex } = badge.dataset
      const label = line && getLineInfo(line)?.labels.find((candidate) =>
        candidate.kind === 'end' && candidate.runId === runId &&
        String(candidate.aliyah.index) === aliyahEndIndex)
      if (!line || !label) continue
      let first: Element = (readingLayout ? findReadingVerseStartWord(root, line, label.verse) : null) ?? line
      // One Side Reading puts the end row above the pasuk that follows the aliyah.
      for (let row = first.previousElementSibling;
        row instanceof HTMLElement && row.matches(READING_ALIYAH_ROW_SELECTOR) && row.offsetHeight > 0;
        row = row.previousElementSibling) first = row
      ends.set(`${runId}:${aliyahEndIndex}`, root.scrollTop + (first.getBoundingClientRect().top - rootRect.top))
    }
    const endPositionFor = (runId: string | undefined, aliyahIndex: PlaybackAliyahIndex | null) =>
      (runId && aliyahIndex ? ends.get(`${runId}:${aliyahIndex}`) : undefined) ?? null
    const nextAnchorByLine = new Map<HTMLElement, ReaderProgressAnchor>()
    const anchors = lines
      .map((line, sourceIndex) => {
        const label =
          line.querySelector('.aliyah-label-text')?.textContent?.trim() ?? '—'
        const aliyahStarts = (line.dataset.aliyahStarts ?? '').split(',')
        const lineInfo = getLineInfo(line)
        // Of the aliyot that start on the line, the anchor is the one a reader there is in.
        const aliyahIndex =
          aliyotInActiveOrder(lineInfo?.aliyahStarts ?? []).at(-1)?.index ??
          parseAliyahIndex(aliyahStarts[aliyahStarts.length - 1])
        const start = readingLayout
          ? lineInfo?.aliyahStarts.find((aliyah) => aliyah.index === aliyahIndex)?.start
          : undefined
        const startWord = start ? findReadingVerseStartWord(root, line, start) : null
        const rect = (startWord ?? line).getBoundingClientRect()
        const anchor: ReaderProgressAnchor = Object.freeze({
          line,
          label: aliyahStarts.includes('1') ? 'ראשון' : label,
          run: lineInfo?.run ?? null,
          aliyahIndex,
          position: root.scrollTop + (rect.top - rootRect.top),
          endPosition: endPositionFor(lineInfo?.run?.id, aliyahIndex),
        })
        return { anchor, sourceIndex }
      })
      .sort(
        (left, right) =>
          left.anchor.position - right.anchor.position ||
          left.sourceIndex - right.sourceIndex,
      )
      .map(({ anchor }) => anchor)
    const frozenAnchors = Object.freeze(anchors)
    const nextRevision = revision + 1
    const nextSnapshot: ReaderProgressAnchorSnapshot = Object.freeze({
      revision: nextRevision,
      anchors: frozenAnchors,
      at: (position: number) => selectAt(frozenAnchors, position),
      endPositionFor,
    })

    for (const anchor of frozenAnchors) {
      if (anchor.line) nextAnchorByLine.set(anchor.line, anchor)
    }

    revision = nextRevision
    anchorByLine = nextAnchorByLine
    cachedSnapshot = nextSnapshot
    dirty = false
    if (timing && startedAt !== undefined) {
      timing.measure('tikkun:reader:progress-anchor-rebuild', {
        start: startedAt,
        end: timing.now(),
        detail: { anchorCount: frozenAnchors.length },
      })
    }
    return nextSnapshot
  }

  const snapshot = () => {
    assertActive()
    if (!dirty && cachedSnapshot) return cachedSnapshot
    return rebuild()
  }

  return {
    snapshot,
    anchorForElement(element) {
      assertActive()
      const line = element.closest<HTMLElement>('[data-line-index]')
      if (!line) return null

      const currentSnapshot = snapshot()
      const exactAnchor = anchorByLine.get(line)
      if (exactAnchor) return exactAnchor

      const rootRect = root.getBoundingClientRect()
      const lineRect = line.getBoundingClientRect()
      const linePosition = root.scrollTop + (lineRect.top - rootRect.top)
      return currentSnapshot.at(linePosition).current
    },
    invalidate() {
      if (destroyed) return
      dirty = true
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      dirty = false
      cachedSnapshot = null
      anchorByLine.clear()
    },
  }
}
