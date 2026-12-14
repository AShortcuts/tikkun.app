import { getLeyningForParsha } from '@hebcal/leyning/dist/esm/leyning'
import { Locale } from '@hebcal/leyning/dist/esm/locale'
import { listTorahBooks } from '../components/torah-reference.ts'
import { toAliyahIndex, toLeiningAliyah } from './hebcal-conversions.ts'
import { LeiningInstanceId, LeiningRunType, type ParshaReading } from './model-types.ts'

export function createParshaReading(slug: string, names: string | string[], weekday = false): ParshaReading {
  const source = getLeyningForParsha(names)
  const divisions = weekday ? source.weekday : source.fullkriyah
  if (!divisions) throw new Error(`Missing aliyot for ${slug}`)
  const englishName = slug === 'beresheet' ? listTorahBooks()[0].label : source.name.en
  const reading: ParshaReading = {
    kind: 'parsha',
    pointedTitle: source.name.he,
    ...(weekday && { weekday }),
    slug,
    title: {
      en: slug === 'vezot-haberacha' ? 'Vezot Haberacha' : `Parshat ${englishName}`,
      he: `${slug === 'vezot-haberacha' ? '' : 'פרשת '}${Locale.hebrewStripNikkud(source.name.he)}`,
    },
    id: LeiningInstanceId.Shacharis,
    isParsha: true,
    runs: [],
  }
  reading.runs = [{
    id: `${weekday ? 'weekday' : 'parsha'}:${slug},main`,
    leining: reading,
    type: LeiningRunType.Main,
    scroll: 'torah',
    aliyot: Object.entries(divisions).map(([index, aliyah]) =>
      toLeiningAliyah(aliyah, toAliyahIndex(index))
    ),
  }]
  return reading
}
