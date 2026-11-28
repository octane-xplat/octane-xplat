import { createRequire } from 'node:module'
import { workshopBuild } from '@octane-xplat/workshop/node'
import { copyExampleAssets, sandboxExamples } from './copy-assets.ts'
import { importsOf, readStories } from './stories.ts'

const require = createRequire(import.meta.url)
const sources = new Set<string>()

for (const story of readStories()) {
  sources.add(story.file)
  for (const specifier of importsOf(story.file)) {
    if (specifier.startsWith(sandboxExamples) || specifier.startsWith('@octane-xplat/demos/')) {
      sources.add(require.resolve(specifier))
    }
  }
}

const { outDir } = await workshopBuild({ outDir: 'dist', base: '/workshop/' })
copyExampleAssets(sources, require, outDir)
