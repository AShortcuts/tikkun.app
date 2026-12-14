import type { LeiningAliyah, LeiningRun } from './model-types.ts'

const pointedNames = ['רִאשׁוֹן', 'שֵׁנִי', 'שְׁלִישִׁי', 'רְבִיעִי', 'חֲמִישִׁי', 'שִׁשִּׁי', 'שְׁבִיעִי', 'שְׁמִינִי']

export function capsuleLabel(index: NonNullable<LeiningAliyah['index']>, run?: LeiningRun) {
  if (index === 'Maftir') return 'Maftir - מַפְטִיר'
  const honor = run?.aliyot.find(aliyah => aliyah.index === index)?.role
  if (honor) return aliyahLabel(index, run, 'en')
  const suffix = ['th', 'st', 'nd', 'rd'][index] ?? 'th'
  return `${index}${suffix} - ${pointedNames[index - 1]}`
}

const names = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'ששי', 'שביעי', 'שמיני']

export function aliyahLabel(index: LeiningAliyah['index'], run?: LeiningRun, language: 'he' | 'en' = 'he') {
  if (!index) return ''
  if (index === 'Maftir') return language === 'he' ? 'מפטיר' : 'Maftir'
  const role = run?.aliyot.find(aliyah => aliyah.index === index)?.role
  if (role === 'chatan-torah') return language === 'he' ? 'חתן תורה' : 'Chatan Torah'
  if (role === 'chatan-beresheet') return language === 'he' ? 'חתן בראשית' : 'Chatan Beresheet'
  return language === 'he' ? names[index - 1] ?? String(index) : `Aliyah ${index}`
}
