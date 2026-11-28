import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { StoryMeta } from '../../../packages/workshop/src/catalog.ts'
import { discoverStories } from '../../../packages/workshop/src/build/discover.ts'
import config from '../workshop.config.ts'

export const root = fileURLToPath(new URL('..', import.meta.url))

export function readStories(): StoryMeta[] {
  const { entries, diagnostics } = discoverStories(root, { ...config.stories, target: 'web' })

  if (diagnostics.length) {
    throw new Error(diagnostics.map(({ file, message }) => `${file}: ${message}`).join('\n'))
  }

  return entries
}

export function importsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8')
  return [...source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"]([^'"]+)['"]/g)].map(
    (match) => match[1],
  )
}
