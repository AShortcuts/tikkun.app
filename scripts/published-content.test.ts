import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import { buildPublishedContent } from './published-content.ts'
import { parsePublishedCatalog } from '../app/updates/published-content.ts'
import { cue, cuePath, publish, recording } from '../app/updates/published-content.fixture.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex')

test('the website publishes every recording and fingerprinted cue file the app accepts', () => {
  const { files, builtIn } = buildPublishedContent(root)
  const latest = files.get('latest.json')!
  const catalog = parsePublishedCatalog(JSON.parse(latest))
  expect(builtIn).toEqual({ digest: sha256(latest), cues: catalog.cues })
  expect(catalog.recordings.length).toBeGreaterThan(0)
  expect(Object.keys(catalog.cues).length).toBeGreaterThan(0)
  for (const [cueFile, digest] of Object.entries(catalog.cues)) {
    const published = files.get(`cues/${digest}.json`)
    expect(published && sha256(published)).toBe(digest)
    expect(JSON.parse(published!)).toEqual(JSON.parse(readFileSync(path.join(root, cueFile), 'utf8')))
  }
  expect(files.size).toBe(new Set(Object.values(catalog.cues)).size + 1)
})

test('the catalog keeps the value that app bundles released through November 2026 require', () => {
  const { files } = publish([recording(1)], { [cuePath(1)]: cue(1) })
  expect(JSON.parse(files.get('latest.json')!).textLayout)
    .toBe('1d67cfcaddf949a41e14981738256b4f839e040a50eadcf17ac228c1e1051371')
})

test('the catalog leaves out private source notes and names the broken cue file', () => {
  const { files } = publish([recording(1)], { [cuePath(1)]: cue(1) })
  expect(files.get('latest.json')).not.toContain('private name')
  expect(() => publish([recording(1)], { [cuePath(1)]: '{"cues": [' })).toThrow(cuePath(1))
})
