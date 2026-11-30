import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { isParshaAudioRecording, type AudioNarrator, type AudioRecording } from '../app/audio/types.ts'
import { cueFileRelativePathForRecording } from '../app/audio/cue-file.ts'
import { audioNarrators, audioRecordings } from '../generated/audio-manifest.ts'
import {
  PUBLISHED_CONTENT_DIRECTORY,
  PUBLISHED_CONTENT_SCHEMA,
  parsePublishedCatalog,
  publishedCueFileName,
  type BuiltInContent,
} from '../app/updates/published-content.ts'

export interface PublishedContent {
  // Paths under PUBLISHED_CONTENT_DIRECTORY: latest.json and cues/<digest>.json.
  files: Map<string, string>
  builtIn: BuiltInContent
}

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex')

// App bundles released through November 2026 only accept a catalog that carries
// this exact value. Current apps ignore it. Remove it once no installed app
// still runs one of those bundles.
const LEGACY_TEXT_LAYOUT = '1d67cfcaddf949a41e14981738256b4f839e040a50eadcf17ac228c1e1051371'

export function createPublishedContent({ narrators, recordings, readCueFile }: {
  narrators: readonly AudioNarrator[]
  recordings: readonly AudioRecording[]
  readCueFile(relativePath: string): string | null
}): PublishedContent {
  const files = new Map<string, string>()
  const cues: Record<string, string> = {}
  const parshaRecordings = recordings.filter(isParshaAudioRecording)
  for (const recording of parshaRecordings) {
    const cuePath = cueFileRelativePathForRecording(recording)
    if (!cuePath) throw new Error(`${recording.id} has no cue file path`)
    const source = readCueFile(cuePath)
    if (source === null) continue
    let payload: unknown
    try {
      payload = JSON.parse(source)
    } catch (error) {
      throw new Error(`${cuePath} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
    }
    const published = JSON.stringify(payload)
    const digest = sha256(published)
    cues[cuePath] = digest
    files.set(publishedCueFileName(digest), published)
  }
  // Publish exactly what installed apps accept, in its normalized form.
  const catalog = parsePublishedCatalog({
    schema: PUBLISHED_CONTENT_SCHEMA,
    narrators,
    recordings: parshaRecordings,
    cues,
  })
  const catalogText = JSON.stringify({ ...catalog, textLayout: LEGACY_TEXT_LAYOUT })
  files.set('latest.json', catalogText)
  return { files, builtIn: { digest: sha256(catalogText), cues: catalog.cues } }
}

export function buildPublishedContent(root: string): PublishedContent {
  return createPublishedContent({
    narrators: audioNarrators,
    recordings: audioRecordings,
    readCueFile(relativePath) {
      const file = path.join(root, relativePath)
      return existsSync(file) ? readFileSync(file, 'utf8') : null
    },
  })
}

// The website build publishes the recording list and cue files for installed apps.
// Native bundles skip them and carry a summary of their own copy instead.
export function publishedContentPlugin(root: string, { native }: { native: boolean }): Plugin {
  return {
    name: 'published-content',
    apply: 'build',
    generateBundle() {
      if (native || this.environment.config.consumer === 'server') return
      for (const [name, source] of buildPublishedContent(root).files) {
        this.emitFile({ type: 'asset', fileName: `${PUBLISHED_CONTENT_DIRECTORY}/${name}`, source })
      }
    },
  }
}
