import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { readStories, root } from './stories.ts'

const expected = new Set<string>()

for (const [file, pkg] of [
  ['index.shared.ts', '@octane-xplat/ui'],
  ['chat/index.ts', '@octane-xplat/ui/chat'],
  ['markdown/index.ts', '@octane-xplat/ui/markdown'],
]) {
  const source = readFileSync(resolve(root, '../../packages/ui/src', file), 'utf8')

  for (const match of source.matchAll(/export\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)/g)) {
    if (
      pkg === '@octane-xplat/ui' &&
      !match[2].includes('/components/') &&
      !match[2].endsWith('.tsrx')
    ) {
      continue
    }

    for (const binding of match[1].split(',')) {
      const name = binding.trim()

      // Context objects are dependencies, not visual component exports.
      if (!/^[A-Z][A-Za-z0-9]*$/.test(name) || name.endsWith('Context')) {
        continue
      }

      expected.add(`${pkg}#${name}`)
    }
  }
}

for (const directory of readdirSync(resolve(root, '../../packages'))) {
  if (['ui', 'workshop'].includes(directory)) {
    continue
  }

  const owner = resolve(root, '../../packages', directory)

  if (!existsSync(resolve(owner, 'src/index.ts'))) {
    continue
  }

  const manifest = JSON.parse(readFileSync(resolve(owner, 'package.json'), 'utf8'))

  if (manifest.private) {
    continue
  }

  const source = readFileSync(resolve(owner, 'src/index.ts'), 'utf8')

  for (const match of source.matchAll(/export\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)/g)) {
    if (!/\.(tsrx|tsx)$/.test(match[2])) {
      continue
    }

    for (const binding of match[1].split(',')) {
      const name = binding.trim()

      if (/^[A-Z][A-Za-z0-9]*$/.test(name)) {
        expected.add(`${manifest.name}#${name}`)
      }
    }
  }
}

const actual = new Set<string>()
const invalid: string[] = []

for (const story of readStories()) {
  if (story.componentId) {
    actual.add(story.componentId)
  } else {
    invalid.push(`${story.id} has no componentId`)
  }
}

const missing = [...expected].filter((id) => !actual.has(id)).sort()
const unknown = [...actual].filter((id) => !expected.has(id)).sort()
const problems = [
  ...missing.map((id) => `missing story for ${id}`),
  ...unknown.map((id) => `unknown component ${id}`),
  ...invalid,
]

if (problems.length) {
  console.error(`Workshop coverage gaps:
${problems.join('\n')}`)
  process.exitCode = 1
} else {
  console.log(
    `Workshop coverage: ${expected.size} public UI, Chat, Markdown and visual leaf exports have stories`,
  )
}
