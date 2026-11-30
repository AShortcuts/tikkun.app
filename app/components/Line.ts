import type { LeiningAliyah } from '../calendar-model/model-types.ts'
import { readingTitle } from '../calendar-model/model-types.ts'
import { aliyahLabel } from '../calendar-model/aliyah-label.ts'
import type { RenderedLineInfo } from '../view-model/scroll-view-model.ts'
import type { AliyahLabel } from '../view-model/aliyah-labeller.ts'
import type { PassageWordSelection } from '../reading/passage-selection.ts'
import type { ScrollName } from '../ref.ts'
import displayRange from '../display-range.ts'
import { verseRangeLabel } from './verse-range-label.ts'
import { createLastReadingHash } from '../reading/last-reading.ts'
import { isInvertedNun, tokenizeReaderWords } from '../reader/word-tokenization.ts'
import { createSpecialLetterRenderer } from '../special-letters.ts'
import textFilter, { pairedKetiv } from '../text-filter.ts'
import { iconMarkup } from './icons.ts'
import { seaShirahLayout } from './sea-shirah-layout.ts'
import {
  defaultReaderPagePresentation,
  type ReaderPagePresentation,
} from '../reader-presentation.ts'

const petuchaClass = (isPetucha: boolean) => (isPetucha ? 'mod-petucha' : '')
const setumaClass = (column: unknown[]) =>
  column.length > 1 ? 'mod-setuma' : ''
const escapeAttribute = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
const stripHebrewMarks = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '')

const renderWords = ({
  annotatedText,
  unannotatedText,
  annotationsEnabled,
  pageNumber,
  lineIndex,
  fragmentIndex,
  renderAnnotatedSpecialLetters,
  renderUnannotatedSpecialLetters,
  readingLayout,
  wordSelection,
  pairedReading,
}: {
  annotatedText: string
  unannotatedText: string
  annotationsEnabled: boolean
  pageNumber: number
  lineIndex: number
  fragmentIndex: number
  renderAnnotatedSpecialLetters: (text: string) => string
  renderUnannotatedSpecialLetters: (text: string) => string
  readingLayout: boolean
  wordSelection?: PassageWordSelection
  pairedReading: boolean
}) => {
  const annotatedWords = tokenizeReaderWords(annotatedText)
  const unannotatedWords = tokenizeReaderWords(unannotatedText)
  const wordCount = Math.max(annotatedWords.length, unannotatedWords.length)

  return Array.from({ length: wordCount }, (_, wordIndex) => {
    const sourceAnnotatedWord = annotatedWords[wordIndex]
    const sourceUnannotatedWord = unannotatedWords[wordIndex]
    // Consume every source word before filtering so special-letter occurrence
    // counters and all token coordinates remain aligned with the full line.
    const sourceAnnotatedMarkup = sourceAnnotatedWord
      ? renderAnnotatedSpecialLetters(sourceAnnotatedWord.text)
      : ''
    const sourceUnannotatedMarkup = sourceUnannotatedWord
      ? renderUnannotatedSpecialLetters(sourceUnannotatedWord.text)
      : ''
    const tokenKey = `${pageNumber}:${lineIndex}:${fragmentIndex}:${wordIndex}`
    const selectedAnnotatedWord = !wordSelection || wordSelection.annotated.has(tokenKey) ? sourceAnnotatedWord : undefined
    const unannotatedSelection = pairedReading ? wordSelection?.annotated : wordSelection?.unannotated
    const selectedUnannotatedWord = !unannotatedSelection || unannotatedSelection.has(tokenKey) ? sourceUnannotatedWord : undefined
    // Match keeps physical Torah lines intact: neighboring words on a passage's
    // first and last line stay in place, faded and outside every token lookup.
    const contextWord = !readingLayout && Boolean(wordSelection) &&
      !selectedAnnotatedWord && !selectedUnannotatedWord
    const annotatedWord = contextWord ? sourceAnnotatedWord : selectedAnnotatedWord
    const unannotatedWord = contextWord ? sourceUnannotatedWord : selectedUnannotatedWord
    if (!annotatedWord && !unannotatedWord) return ''
    const annotatedMarkup = annotatedWord ? sourceAnnotatedMarkup : ''
    const unannotatedMarkup = unannotatedWord ? sourceUnannotatedMarkup : ''
    const activeWord = annotationsEnabled ? annotatedWord : unannotatedWord
    const activeMarkup = annotationsEnabled
      ? annotatedMarkup
      : unannotatedMarkup
    const alternateMarkup = annotationsEnabled
      ? unannotatedMarkup
      : annotatedMarkup
    const endsPasuk = Boolean(annotatedWord?.text.includes('׃'))
    const plainEndsPasuk = pairedReading || !wordSelection ? endsPasuk : wordSelection.unannotatedVerseEnds.has(tokenKey)
    const activeEndsPasuk = annotationsEnabled ? endsPasuk : plainEndsPasuk
    const decorationOnly = isInvertedNun(sourceAnnotatedWord?.text ?? '') ||
      Boolean(wordSelection && !annotatedWord && isInvertedNun(unannotatedWord?.text ?? ''))
    return `<span
        class="word ${activeWord?.isKri ? 'ktiv-kri' : ''}${endsPasuk ? ' mod-sof-pasuk' : ''}${contextWord ? ' mod-passage-context' : ''}"
        ${decorationOnly || contextWord ? '' : `data-token-key="${tokenKey}"`}
        ${contextWord ? `aria-hidden="true" data-context-key="${tokenKey}"` : `data-page-number="${pageNumber}"
        data-line-index="${lineIndex}"
        data-fragment-index="${fragmentIndex}"
        data-word-index="${wordIndex}"`}
        data-annotations-mode="${annotationsEnabled ? 'on' : 'off'}"
        data-annotations-alternate="${escapeAttribute(alternateMarkup)}"
        data-annotations-on-text="${escapeAttribute(annotatedWord?.text ?? '')}"
        data-annotations-on-present="${Boolean(annotatedWord)}"
        data-annotations-off-present="${Boolean(unannotatedWord)}"
        data-annotations-on-kri="${Boolean(annotatedWord?.isKri)}"
        data-annotations-off-kri="${Boolean(unannotatedWord?.isKri)}"
        ${activeWord ? '' : 'hidden'}
      >${activeMarkup}</span>${
        readingLayout && (endsPasuk || wordSelection && plainEndsPasuk)
          ? `<br class="reader-pasuk-break" aria-hidden="true"${wordSelection ? ` data-annotations-on-break="${endsPasuk}" data-annotations-off-break="${plainEndsPasuk}"${activeEndsPasuk ? '' : ' style="display:none"'}` : ''}>`
          : ''
      }`
  }).join(' ')
}

const addLabelBreakOpportunities = (label: string) =>
  label.replace(/([־-])/g, '$1<wbr>')

const aliyahStartTitle = (run: RenderedLineInfo['run']) =>
  run ? readingTitle(run.leining).he.replace(/^פרשת /, '') : ''

const aliyahStartLabel = (aliyahStarts: LeiningAliyah[], run: RenderedLineInfo['run']) =>
  aliyahStarts
    .map((aliyah) => aliyahLabel(aliyah.index, run))
    .filter(Boolean)
    .join(', ')

const aliyahStartVerseRange = (aliyahStarts: LeiningAliyah[]) =>
  aliyahStarts
    .map((aliyah) => verseRangeLabel(aliyah))
    .join(', ')

const renderLabelBadge = (label: AliyahLabel, run: RenderedLineInfo['run']) => {
  // An end label names an aliyah without offering its controls.
  const aliyah = label.kind === 'start' ? label.aliyah : undefined
  // The reading's title stands for the first aliyah, and Reading names that aliyah after it.
  const firstAliyahName = aliyah?.index === 1 ? aliyahLabel(1, run) : ''
  return `
  <span
    class="aliyah-badge${aliyah?.index ? ' mod-with-audio' : ''}${label.kind === 'end' ? ' mod-end' : ''}"
    ${aliyah?.index ? `data-aliyah-marker="true"` : ''}
    data-run-id="${label.runId}"
    ${aliyah?.index ? `data-aliyah-index="${aliyah.index}"` : ''}
    ${label.kind === 'end' && label.aliyah.index ? `data-aliyah-end-index="${label.aliyah.index}"` : ''}
    ${aliyah?.index ? `data-aliyah-start-label="${escapeAttribute(aliyahLabel(aliyah.index, run))}" data-aliyah-start-verse="${escapeAttribute(verseRangeLabel(aliyah))}"` : ''}
  >
    ${
      aliyah?.index
        ? `<button
            type="button"
            class="aliyah-audio-button"
            data-audio-button="true"
            data-run-id="${label.runId}"
            data-aliyah-index="${aliyah.index}"
            aria-label="Play ${label.text}"
          >${iconMarkup('play')}</button>`
        : ''
    }
    <span class="aliyah-label-text">${addLabelBreakOpportunities(label.text)}</span>
    ${firstAliyahName && firstAliyahName !== label.text ? `<span class="aliyah-first-mark">${firstAliyahName}</span>` : ''}
    ${aliyah ? `<span class="aliyah-range-text">${verseRangeLabel(aliyah)}</span>` : ''}
    ${renderAliyahLink(label.text, run, aliyah)}
  </span>
`
}

const renderAliyahLink = (
  label: string,
  run: RenderedLineInfo['run'],
  aliyah: LeiningAliyah | undefined,
) => {
  if (!run || !aliyah?.start) return ''

  const href = createLastReadingHash(run, aliyah.start)
  return `
    <button
      type="button"
      class="aliyah-link"
      data-aliyah-link="true"
      data-aliyah-url="${escapeAttribute(href)}"
      aria-label="Copy link to ${escapeAttribute(label)}"
      title="Copy link to ${escapeAttribute(label)}"
    ><span data-aliyah-link-icon="link">${iconMarkup('link')}</span><span data-aliyah-link-icon="check" hidden>${iconMarkup('check')}</span></button>
  `
}

type ReaderTextSurface = 'single' | 'tikkun' | 'torah'

type MatchShirahLayout = {
  kind: 'haazinu' | 'sea'
  pattern:
    | 'columns-2'
    | 'fragments-2'
    | 'fragments-3'
    | 'extended-left'
    | 'opening'
    | 'penultimate'
    | 'closing'
}

export const getMatchShirahLayout = (
  text: string[][],
  reference: RenderedLineInfo['focalRef'],
  pageNumber: number,
  lineIndex: number,
): MatchShirahLayout | null => {
  const seaLayout =
    reference?.b === 2 &&
    seaShirahLayout(pageNumber, lineIndex)
  if (seaLayout) return { kind: 'sea', pattern: seaLayout.pattern }
  if (!reference) return null

  if (
    reference.b === 5 &&
    reference.c === 32 &&
    reference.v >= 1 &&
    reference.v <= 43 &&
    text.length === 2
  ) {
    return { kind: 'haazinu', pattern: 'columns-2' }
  }

  return null
}

export const renderTextFlow = ({
  text,
  scroll = 'torah',
  references,
  annotationsEnabled,
  pageNumber,
  lineIndex,
  presentation,
  surface,
  wordSelection,
}: {
  text: string[][]
  scroll?: ScrollName
  references: (
    | RenderedLineInfo['focalRef']
    | RenderedLineInfo['verses'][number]
  )[]
  annotationsEnabled: boolean
  pageNumber: number
  lineIndex: number
  presentation: ReaderPagePresentation
  surface: ReaderTextSurface
  wordSelection?: PassageWordSelection
}) => {
  const fixedAnnotations =
    surface === 'tikkun' ? true : surface === 'torah' ? false : null
  const enabled = fixedAnnotations ?? annotationsEnabled
  const renderAnnotatedSpecialLetters = createSpecialLetterRenderer(references, scroll)
  const renderUnannotatedSpecialLetters =
    createSpecialLetterRenderer(references, scroll)

  return `<div
    class="reader-text-side mod-${surface}"
    data-reader-canonical="${surface !== 'torah'}"
    ${fixedAnnotations === null ? '' : `data-reader-annotations="${enabled ? 'on' : 'off'}"`}
    ${surface === 'torah' ? 'aria-hidden="true"' : ''}
  >
    <div class="reader-text-flow">
      ${text
        .map(
          (column, columnIndex) => `
        <div class="column">
          ${column
            .map((fragment, fragmentIndex) => {
              const annotatedText = textFilter({
                text: fragment,
                annotated: true,
              })
              const unannotatedText =
                presentation.layout === 'reading' && presentation.sides === 'two'
                  ? stripHebrewMarks(pairedKetiv(fragment))
                  : textFilter({ text: fragment, annotated: false })

              return `
            <span class="fragment ${setumaClass(column)}">${renderWords(
              {
                annotatedText,
                unannotatedText,
                annotationsEnabled: enabled,
                pageNumber,
                lineIndex,
                fragmentIndex: columnIndex * 100 + fragmentIndex,
                renderAnnotatedSpecialLetters,
                renderUnannotatedSpecialLetters,
                readingLayout: presentation.layout === 'reading',
                pairedReading: presentation.layout === 'reading' && presentation.sides === 'two',
                wordSelection,
              },
            )}</span>
          `
            })
            .join('')}
        </div>
      `,
        )
        .join('')}
    </div>
  </div>`
}

const renderLineAttributes = ({
  pageNumber,
  lineIndex,
  run,
  aliyahStarts,
  startTitle,
  startLabel,
  startVerse,
  mirror,
}: {
  pageNumber: number
  lineIndex: number
  run: RenderedLineInfo['run']
  aliyahStarts: LeiningAliyah[]
  startTitle: string
  startLabel: string
  startVerse: string
  mirror: boolean
}) => `
    data-line-index="${lineIndex}"
    data-page-number="${pageNumber}"
    ${mirror ? 'data-reader-mirror="true"' : 'data-class="line"'}
    ${run ? `data-run-id="${run.id}"` : ''}
    ${
      !mirror && aliyahStarts.length
        ? `data-aliyah-starts="${aliyahStarts
            .map((aliyah) => aliyah.index)
            .join(',')}"`
        : ''
    }
    ${
      !mirror && aliyahStarts.length && startTitle
        ? `data-aliyah-start-title="${escapeAttribute(startTitle)}"`
        : ''
    }
    ${
      !mirror && aliyahStarts.length && startLabel
        ? `data-aliyah-start-label="${escapeAttribute(startLabel)}"`
        : ''
    }
    ${
      !mirror && aliyahStarts.length && startVerse
        ? `data-aliyah-start-verse="${escapeAttribute(startVerse)}"`
        : ''
    }
  `

const Line = ({
  pageNumber,
  scroll = 'torah',
  text,
  verses,
  focalRef,
  isPetucha,
  labels,
  aliyahStarts,
  run,
  lineIndex,
  annotationsEnabled = true,
  presentation = defaultReaderPagePresentation,
  surface = 'single',
  mirror = false,
  renderVerseGutter = true,
  pageReference,
  wordSelection,
}: {
  pageNumber: number
  lineIndex: number
  annotationsEnabled?: boolean
  presentation?: ReaderPagePresentation
  surface?: ReaderTextSurface
  mirror?: boolean
  renderVerseGutter?: boolean
  pageReference?: RenderedLineInfo['focalRef']
  wordSelection?: PassageWordSelection
} & RenderedLineInfo) => {
  const startLabel = aliyahStartLabel(aliyahStarts, run)
  const startTitle = aliyahStartTitle(run)
  const startVerse = aliyahStartVerseRange(aliyahStarts)
  const references = [focalRef, ...verses]
  const shirahReference = verses[0] ?? focalRef ?? pageReference
  const matchShirahLayout =
    presentation.layout === 'match'
      ? getMatchShirahLayout(
          text,
          shirahReference,
          pageNumber,
          lineIndex,
        )
      : null
  const isShirah =
    presentation.layout === 'match'
      ? text.length > 1 || matchShirahLayout !== null
      : false
  const lineAttributes = renderLineAttributes({
    pageNumber,
    lineIndex,
    run,
    aliyahStarts,
    startTitle,
    startLabel,
    startVerse,
    mirror,
  })
  const textSurfaces =
    presentation.sides === 'two' && surface === 'single'
      ? (['tikkun', 'torah'] as const)
          .map((side) =>
            renderTextFlow({
              text,
              scroll,
              references,
              annotationsEnabled,
              pageNumber,
              lineIndex,
              presentation,
              surface: side,
              wordSelection,
            }),
          )
          .join('')
      : renderTextFlow({
          text,
          scroll,
          references,
          annotationsEnabled,
          pageNumber,
          lineIndex,
          presentation,
          surface,
          wordSelection,
        })

  if (presentation.layout === 'reading') {
    return `
      <div
        class="${mirror ? 'reader-mirror-line' : 'line'} mod-reading-line${
          isShirah ? ' mod-shirah' : ''
        }"
        ${lineAttributes}
      >
        <div class="line-content">${textSurfaces}</div>
        ${
          renderVerseGutter
            ? verses
                .map(
                  // Reading gives each pasuk its own row, so each gets its own number.
                  (verse) => `<div class="line-gutter mod-verses">
                <span class="location-indicator mod-verses">${displayRange.asVersesRange(
                  [verse],
                )}</span>
              </div>`,
                )
                .join('')
            : ''
        }
        ${
          mirror
            ? ''
            : `<div class="line-gutter mod-aliyot">
                <span class="location-indicator mod-aliyot" data-target-id="aliyot-range">${labels
                  .map((label) => renderLabelBadge(label, run))
                  .join('')}</span>
              </div>`
        }
      </div>
    `
  }

  return `
  <tr
    class="${isShirah ? 'mod-shirah' : ''}"
    ${lineAttributes}
    ${
      matchShirahLayout
        ? `data-shirah-kind="${matchShirahLayout.kind}" data-shirah-pattern="${matchShirahLayout.pattern}"`
        : ''
    }
  >
    <td class="line ${petuchaClass(isPetucha)}">
      <div class="line-content">${textSurfaces}</div>
      <div class="line-gutter mod-verses">
        <span class="location-indicator mod-verses">${displayRange.asVersesRange(
          verses,
        )}</span>
      </div>
      <div class="line-gutter mod-aliyot">
        <span class="location-indicator mod-aliyot" data-target-id="aliyot-range">${labels
          .map((label) => renderLabelBadge(label, run))
          .join('')}</span>
      </div>
    </td>
  </tr>
`
}

export default Line
