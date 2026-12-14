import type { PrintOptions } from './print-model.ts'

export const MAX_SCALING = 200
export const MAX_READING_FONT_SIZE = 48
export const COLUMN_TURN_HEIGHT = 28

type SectionSize = { height: number, width: number, breakPoints: number[] }
type SheetSize = { width: number, height: number, firstPageExtra: number }
type Slice = { index: number, scale: number, offset: number, height: number, continued: boolean }

function sliceEnd({ height, breakPoints }: SectionSize, offset: number, space: number, scale: number) {
  if (!scale || height - offset <= space / scale) return height
  const bottom = offset + space / scale
  return Math.max(offset, ...breakPoints.filter(point => point > offset && point <= bottom))
}

function sectionSlices(section: SectionSize, index: number, scale: number, firstSpace: number, fullSpace: number, limit: number) {
  const slices: Slice[] = []
  let remaining = 0
  let offset = 0
  while (offset < section.height - 1) {
    if (slices.length >= limit) return null
    const space = slices.length ? fullSpace : firstSpace
    const end = sliceEnd(section, offset, space, scale)
    if (end <= offset) return null
    const height = Math.min(space, (end - offset) * scale)
    slices.push({ index, scale, offset, height, continued: false })
    remaining = space - height
    offset = end
  }
  return { slices, remaining }
}

// Run the same pagination on measured rows for both the preview and Max fit.
// Trying other percentages never requires laying out the Hebrew text again.
function paginate(sections: SectionSize[], sheet: SheetSize, shrink: boolean, scaling: number, limit = Infinity) {
  const slices: Slice[] = []
  let pageCount = 0
  let remaining = 0
  let exceedsWidth = false
  const available = () => sheet.height - (pageCount === 0 ? sheet.firstPageExtra : 0)
  for (const [index, section] of sections.entries()) {
    const { height, width } = section
    const baseline = shrink ? Math.min(1, available() / height) : 1
    const scale = baseline * scaling / 100
    exceedsWidth ||= width * scale > sheet.width + 0.5
    if (exceedsWidth && Number.isFinite(limit)) return null
    const scaledHeight = height * scale
    if (scale > 0 && remaining >= COLUMN_TURN_HEIGHT + scaledHeight) {
      slices.push({ index, scale, offset: 0, height: scaledHeight, continued: true })
      remaining -= COLUMN_TURN_HEIGHT + scaledHeight
      continue
    }
    const pages = sectionSlices(section, index, scale, available(), sheet.height, limit - pageCount)
    if (!pages) return null
    slices.push(...pages.slices)
    pageCount += pages.slices.length
    remaining = pages.remaining
  }
  return { slices, pageCount, exceedsWidth }
}

export function readingMaxFit(current: number, pageCount: number, sheet: SheetSize, measure: (size: number) => SectionSize) {
  let best = current
  let upper = MAX_READING_FONT_SIZE
  while (best < upper) {
    const size = Math.ceil((best + upper) / 2)
    if (paginate([measure(size)], sheet, false, 100, pageCount)) best = size
    else upper = size - 1
  }
  return best
}

export function printPagination(sections: SectionSize[], sheet: SheetSize, options: Pick<PrintOptions, 'layout' | 'overflow' | 'scaling'>) {
  const match = options.layout === 'match'
  const shrink = match && options.overflow === 'shrink'
  const preview = paginate(sections, sheet, shrink, match ? options.scaling : 100)
  if (!preview) throw new Error('This content is too large for a page. Reduce Scaling or use Shrink to fit.')
  let maxFit = 0
  if (match) {
    // A zero-scale preview hides the masthead and page breaks. Use the normal
    // page count when recovering from zero.
    const limit = options.scaling === 0 ? paginate(sections, sheet, shrink, 100)?.pageCount ?? preview.pageCount : preview.pageCount
    for (let percent = MAX_SCALING; percent > 0; percent--) {
      if (paginate(sections, sheet, shrink, percent, limit)) {
        maxFit = percent
        break
      }
    }
  }
  return { ...preview, maxFit }
}
