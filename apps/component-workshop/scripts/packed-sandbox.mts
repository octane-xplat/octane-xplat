import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from 'node:fs'

import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { copyExampleAssets, sandboxExamples } from './copy-assets.ts'
import { importsOf, readStories } from './stories.ts'

const require = createRequire(import.meta.url)
const packageName = '@octane-xplat/astryx-sandbox'
let packageRoot = dirname(require.resolve(`${packageName}/styles.css`))

// Locate the package owning the resolved export, including in an installed archive.
for (;;) {
  if (existsSync(join(packageRoot, 'package.json'))) {
    const manifest = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'))

    if (manifest.name === packageName) {
      break
    }
  }

  const parent = dirname(packageRoot)

  if (parent === packageRoot) {
    throw new Error(`Cannot find ${packageName} package root`)
  }

  packageRoot = parent
}

const scratchParent = join(homedir(), 'agent-scratch', 'octane-xplat')

mkdirSync(scratchParent, { recursive: true })

const scratch = mkdtempSync(join(scratchParent, 'workshop-packed-sandbox-'))

try {
  execFileSync(
    'bun',
    [
      'pm',
      'pack',
      '--ignore-scripts',
      '--gzip-level',
      '1',
      '--filename',
      join(scratch, 'sandbox.tgz'),
      '--quiet',
    ],
    { cwd: packageRoot, stdio: 'inherit' },
  )

  const fixture = join(scratch, 'workshop')
  const packageDir = join(fixture, 'node_modules', packageName)

  mkdirSync(packageDir, { recursive: true })
  execFileSync('tar', [
    '-xzf',
    join(scratch, 'sandbox.tgz'),
    '-C',
    packageDir,
    '--strip-components=1',
  ])

  const entries = new Set(
    readStories().flatMap(({ file }) => importsOf(file).filter((spec) => spec.startsWith(sandboxExamples))),
  )

  if (!entries.size) {
    throw new Error('Workshop stories have no sandbox examples')
  }

  const packedRequire = createRequire(join(fixture, 'package.json'))
  const packedExamples = [...entries].map((specifier) => packedRequire.resolve(specifier))

  packedRequire.resolve(`${packageName}/styles.css`)
  packedRequire.resolve(`${packageName}/icons`)
  copyExampleAssets(packedExamples, packedRequire, join(fixture, 'dist'))

  console.log(`Workshop: ${entries.size} example imports resolve from packed sandbox`)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
