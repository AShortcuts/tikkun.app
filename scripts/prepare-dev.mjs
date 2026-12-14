import { generateEstherIndex } from './generate-esther-index.mjs'
import { generateTorahIndex } from './generate-torah-index.mjs'

if (await generateTorahIndex()) console.log('Generated compact Torah index')
if (await generateEstherIndex()) console.log('Generated Esther index')

// Load the reading code only after its indexes are current.
const { updatePublicReadingManifest } = await import('./generate-public-reading-manifest.mjs')
await updatePublicReadingManifest()
