import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'

import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const fixtureRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../typegen-fixture')
const root = resolve(fixtureRoot, '../..')
const temporary = mkdtempSync(join(tmpdir(), 'tsrx-typegen-packed-'))
const workspaceRoot = join(temporary, 'workspace')
const packageRoot = join(workspaceRoot, 'packages/typegen-fixture')
const packageOutput = join(temporary, 'package')
const consumerRoot = join(temporary, 'consumer')
const packOutput = join(temporary, 'pack')

mkdirSync(packageOutput, { recursive: true })
mkdirSync(consumerRoot, { recursive: true })
mkdirSync(packOutput, { recursive: true })

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' })

  if (result.stdout) {
    process.stdout.write(result.stdout)
  }

  if (result.stderr) {
    process.stderr.write(result.stderr)
  }

  if (result.status !== 0) {
    throw new Error(`${command} exited with ${result.status}`)
  }
}

try {
  // These probes deliberately mutate sources and generated declarations. Keep
  // them separate from Turbo's fixture typegen/pack tasks and other test runs.
  cpSync(fixtureRoot, packageRoot, {
    recursive: true,
    filter: (source) => !['node_modules', '.turbo', 'generated'].includes(basename(source)),
  })

  for (const file of ['tsconfig.base.json', 'package.json']) {
    cpSync(join(root, file), join(workspaceRoot, file))
  }

  symlinkSync(
    join(root, 'packages/tsrx-typegen'),
    join(workspaceRoot, 'packages/tsrx-typegen'),
    'dir',
  )

  symlinkSync(join(root, 'packages/jsx'), join(workspaceRoot, 'packages/jsx'), 'dir')

  symlinkSync(join(root, 'node_modules'), join(workspaceRoot, 'node_modules'), 'dir')
  symlinkSync(join(fixtureRoot, 'node_modules'), join(packageRoot, 'node_modules'), 'dir')

  run('bun', ['pm', 'pack', '--destination', packOutput], packageRoot)

  const tarball = readdirSync(packOutput).find((name) => name.endsWith('.tgz'))

  assert.ok(tarball, 'bun pm pack produced a tarball')
  run('tar', ['-xzf', join(packOutput, tarball), '-C', packageOutput], temporary)

  const extracted = join(packageOutput, 'package')
  const packedManifest = JSON.parse(readFileSync(join(extracted, 'package.json'), 'utf8'))
  const typeEntry = packedManifest.exports['.'].types

  assert.ok(readFileSync(join(extracted, typeEntry), 'utf8'), 'the public type entry is packed')

  const modules = join(consumerRoot, 'node_modules')

  mkdirSync(modules, { recursive: true })

  const packageLink = join(modules, packedManifest.name)

  mkdirSync(dirname(packageLink), { recursive: true })
  cpSync(extracted, packageLink, { recursive: true })
  symlinkSync(join(packageRoot, 'node_modules/octane'), join(modules, 'octane'), 'dir')
  writeFileSync(
    join(consumerRoot, 'consumer.ts'),
    `
import { Badge, Box, Card, createBadge, decode, type BoxProps } from '${packedManifest.name}'
import { format } from '${packedManifest.name}/format'
const props: BoxProps<number> = { value: 42 }
Box(props)
Badge({ label: 'ready', tone: 'quiet' })
Card({ title: 'surface' })
Card.Header({ text: 'title' })
createBadge('fallback')({ label: 'explicit' })
decode(42).value.toFixed()
format(props.value).toFixed()
// @ts-expect-error value is required
Box({})
// @ts-expect-error inline label prop is required
Badge({})
// @ts-expect-error compound member keeps its own props
Card.Header({ text: 42 })
// @ts-expect-error factory component keeps its prop contract
createBadge('fallback')({ label: 42 })
// @ts-expect-error overloads preserve accepted inputs
decode(false)
// @ts-expect-error generic result stays numeric
const value: string = format(props.value)
void value
`,
  )

  for (const mode of [
    { name: 'bundler', module: 'esnext', moduleResolution: 'bundler' },
    { name: 'nodenext', module: 'nodenext', moduleResolution: 'nodenext' },
  ]) {
    const configPath = join(consumerRoot, `tsconfig.${mode.name}.json`)

    writeFileSync(
      configPath,
      JSON.stringify(
        {
          compilerOptions: {
            strict: true,
            noEmit: true,
            module: mode.module,
            moduleResolution: mode.moduleResolution,
            target: 'esnext',
            skipLibCheck: false,
          },
          files: ['consumer.ts'],
        },
        null,
        2,
      ),
    )

    run(
      process.execPath,
      [join(root, 'node_modules/typescript/bin/tsc'), '--project', configPath],
      consumerRoot,
    )
  }

  const generatedEntry = join(packageRoot, 'types/generated/index.d.ts')
  const generatedOriginal = readFileSync(generatedEntry, 'utf8')
  const stale = `${generatedOriginal}\n// stale output probe\n`

  try {
    writeFileSync(generatedEntry, stale)

    const check = spawnSync(
      process.execPath,
      [
        join(root, 'packages/tsrx-typegen/src/cli.ts'),
        '--project',
        'tsconfig.types.json',
        '--check',
      ],
      { cwd: packageRoot, encoding: 'utf8' },
    )

    assert.notEqual(check.status, 0, 'check mode rejects stale declarations')
    assert.match(check.stderr, /index\.d\.ts is stale/)
    assert.equal(readFileSync(generatedEntry, 'utf8'), stale, 'check mode does not rewrite output')
  } finally {
    writeFileSync(generatedEntry, generatedOriginal)
  }

  // A parameter with an initializer before a required parameter widens to
  // `| undefined` in native tsc emit — the full program emits it correctly
  // where the removed isolated-declarations transpile path could not.
  const defaultedSource = join(packageRoot, 'src/defaulted.ts')
  const defaultedEntry = join(packageRoot, 'src/index.ts')
  const defaultedEntryOriginal = readFileSync(defaultedEntry, 'utf8')
  const defaultedManifest = join(packageRoot, 'types/generated/.tsrx-typegen-manifest.json')
  const defaultedManifestOriginal = readFileSync(defaultedManifest, 'utf8')
  const defaultedGenerated = readFileSync(generatedEntry, 'utf8')

  writeFileSync(
    defaultedSource,
    `export function defaulted(size: number = 0, label: string): string {
	return \`\${size}:\${label}\`
}
`,
  )

  writeFileSync(
    defaultedEntry,
    `${defaultedEntryOriginal}\nexport { defaulted } from './defaulted'\n`,
  )

  try {
    const defaulted = spawnSync(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      { cwd: packageRoot, encoding: 'utf8' },
    )

    assert.equal(
      defaulted.status,
      0,
      `native emit accepts a defaulted parameter before a required one\n${defaulted.stderr}`,
    )

    const declaration = readFileSync(join(packageRoot, 'types/generated/defaulted.d.ts'), 'utf8')

    assert.match(declaration, /size: number \| undefined/)
  } finally {
    writeFileSync(defaultedEntry, defaultedEntryOriginal)
    rmSync(defaultedSource)
    writeFileSync(generatedEntry, defaultedGenerated)
    writeFileSync(defaultedManifest, defaultedManifestOriginal)
    rmSync(join(packageRoot, 'types/generated/defaulted.d.ts'), { force: true })
  }

  run('bun', ['typegen:check'], packageRoot)
  run('bun', ['run', 'tsrx-typegen', '--target', 'octane', '--check'], packageRoot)

  const includedDeclaration = join(packageRoot, 'src/IncludedDeclaration.d.ts')
  const declarationReader = join(packageRoot, 'src/DeclarationReader.ts')
  const declarationIndex = join(packageRoot, 'src/declaration-input-index/index.d.ts')
  const declEntry = join(packageRoot, 'src/index.ts')
  const declEntryOriginal = readFileSync(declEntry, 'utf8')

  try {
    mkdirSync(dirname(declarationIndex), { recursive: true })
    writeFileSync(declarationIndex, 'export interface PublicInput { value: string }\n')
    writeFileSync(
      includedDeclaration,
      `export interface Included { value: string }
export type PublicSurface = typeof import('./declaration-input-index/index')
`,
    )

    writeFileSync(
      declarationReader,
      `import type { Included } from './IncludedDeclaration'
export function readIncluded(value: Included): Included { return value }
`,
    )

    writeFileSync(
      declEntry,
      `${declEntryOriginal}\nexport { readIncluded } from './DeclarationReader'\n`,
    )

    run('bun', ['typegen'], packageRoot)
    assert.equal(
      readFileSync(join(packageRoot, 'types/generated/IncludedDeclaration.d.ts'), 'utf8'),
      readFileSync(includedDeclaration, 'utf8').replace(
        "'./declaration-input-index/index'",
        "'./declaration-input-index/index.js'",
      ),
    )

    assert.match(
      readFileSync(join(packageRoot, 'types/generated/DeclarationReader.d.ts'), 'utf8'),
      /['"]\.\/IncludedDeclaration\.js['"]/,
    )

    run('bun', ['run', 'tsrx-typegen', '--pack-check'], packageRoot)
    writeFileSync(
      includedDeclaration,
      'export interface Included { value: string; extra?: number }\n',
    )

    const staleInput = spawnSync(
      process.execPath,
      [
        join(root, 'packages/tsrx-typegen/src/cli.ts'),
        '--project',
        'tsconfig.types.json',
        '--check',
      ],
      { cwd: packageRoot, encoding: 'utf8' },
    )

    assert.notEqual(staleInput.status, 0, 'check mode detects changed declaration inputs')
    assert.match(staleInput.stderr, /IncludedDeclaration\.d\.ts is stale/)
  } finally {
    writeFileSync(declEntry, declEntryOriginal)
    rmSync(includedDeclaration, { force: true })
    rmSync(declarationReader, { force: true })
    rmSync(dirname(declarationIndex), { recursive: true, force: true })
  }

  run('bun', ['typegen'], packageRoot)

  const collisionName = `collision-${process.pid}`
  const collidingSources = [
    join(packageRoot, `src/${collisionName}.ts`),
    join(packageRoot, `src/${collisionName}.tsrx`),
  ]

  const collisionEntry = join(packageRoot, 'src/index.ts')
  const collisionEntryOriginal = readFileSync(collisionEntry, 'utf8')

  try {
    for (const source of collidingSources) {
      writeFileSync(source, 'export {}\n')
    }

    writeFileSync(
      collisionEntry,
      `${collisionEntryOriginal}\nexport * from './${collisionName}.ts'\nexport * from './${collisionName}.tsrx'\n`,
    )

    const collision = spawnSync(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      { cwd: packageRoot, encoding: 'utf8' },
    )

    assert.notEqual(collision.status, 0, 'same-name source files cannot overwrite declarations')
    assert.match(collision.stderr, /TS5056|source output collision/)
  } finally {
    writeFileSync(collisionEntry, collisionEntryOriginal)
    for (const source of collidingSources) {
      rmSync(source, { force: true })
    }
  }

  const outputDir = join(packageRoot, 'types/generated')
  const outputManifest = join(outputDir, '.tsrx-typegen-manifest.json')
  const originalOutputManifest = readFileSync(outputManifest, 'utf8')
  const caseEntry = collisionEntry
  const lowerName = `caseonly-${process.pid}`
  const upperName = `CaseOnly-${process.pid}`
  const lowerSource = join(packageRoot, `src/${lowerName}.tsrx`)
  const upperSource = join(packageRoot, `src/${upperName}.tsrx`)
  const caseEntryOriginal = readFileSync(collisionEntry, 'utf8')

  try {
    writeFileSync(lowerSource, "export function caseOnly() { return 'lower' }\n")
    writeFileSync(caseEntry, `${caseEntryOriginal}\nexport * from './${lowerName}.tsrx'\n`)
    run(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      packageRoot,
    )

    const lowerOutput = `${lowerName}.d.ts`

    assert.ok(JSON.parse(readFileSync(outputManifest, 'utf8')).files.includes(lowerOutput))
    rmSync(lowerSource)
    writeFileSync(upperSource, "export function caseOnly() { return 'upper' }\n")
    writeFileSync(caseEntry, `${caseEntryOriginal}\nexport * from './${upperName}.tsrx'\n`)
    run(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      packageRoot,
    )

    const upperOutput = `${upperName}.d.ts`
    const outputNames = readdirSync(outputDir).filter(
      (name) => name.toLowerCase() === lowerOutput.toLowerCase(),
    )

    assert.deepEqual(outputNames, [upperOutput], 'case-only renames replace their owned output')

    const updatedFiles = JSON.parse(readFileSync(outputManifest, 'utf8')).files

    assert.ok(updatedFiles.includes(upperOutput))
    assert.ok(!updatedFiles.includes(lowerOutput))
  } finally {
    writeFileSync(caseEntry, caseEntryOriginal)
    rmSync(lowerSource, { force: true })
    rmSync(upperSource, { force: true })
    for (const name of readdirSync(outputDir)) {
      if (name.toLowerCase() === `${lowerName}.d.ts`.toLowerCase()) {
        rmSync(join(outputDir, name), { force: true })
      }
    }

    writeFileSync(outputManifest, originalOutputManifest)
  }

  const overrideConfigPath = join(packageRoot, 'tsrx-typegen.json')
  const originalConfig = readFileSync(overrideConfigPath, 'utf8')
  // An override replaces a managed emitted declaration; it cannot rescue a
  // same-name collision because native tsc refuses duplicate outputs first.
  const overrideDeclaration = 'format.d.ts'
  const overrideSource = join(packageRoot, `types/overrides/${overrideDeclaration}`)
  const overrideText = "export interface CollisionContract { kind: 'override' }\n"

  try {
    mkdirSync(dirname(overrideSource), { recursive: true })
    writeFileSync(overrideSource, overrideText)

    const config = JSON.parse(originalConfig)

    config.overrides = {
      ...config.overrides,
      [overrideDeclaration]: `types/overrides/${overrideDeclaration}`,
    }

    writeFileSync(overrideConfigPath, JSON.stringify(config, null, 2) + '\n')
    run(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      packageRoot,
    )

    assert.equal(
      readFileSync(join(packageRoot, `types/generated/${overrideDeclaration}`), 'utf8'),
      overrideText,
    )

    run('bun', ['typegen:check'], packageRoot)
  } finally {
    writeFileSync(overrideConfigPath, originalConfig)
    rmSync(overrideSource, { force: true })
  }

  run('bun', ['typegen'], packageRoot)

  const invalidSource = join(packageRoot, 'src/Invalid.tsrx')
  const generatedBeforeFailure = readFileSync(generatedEntry, 'utf8')
  const invalidEntryOriginal = readFileSync(collisionEntry, 'utf8')

  try {
    writeFileSync(invalidSource, 'export function Invalid( {\n')
    writeFileSync(collisionEntry, `${invalidEntryOriginal}\nexport * from './Invalid.tsrx'\n`)

    const failedTransform = spawnSync(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      { cwd: packageRoot, encoding: 'utf8' },
    )

    assert.notEqual(failedTransform.status, 0, 'transform diagnostics prevent declaration output')
    assert.match(failedTransform.stderr, /declaration emit failed/)
    assert.equal(readFileSync(generatedEntry, 'utf8'), generatedBeforeFailure)
  } finally {
    writeFileSync(collisionEntry, invalidEntryOriginal)
    rmSync(invalidSource, { force: true })
  }

  run('bun', ['typegen:check'], packageRoot)

  const factorySource = join(packageRoot, 'src/Factory.tsrx')
  const factoryOriginal = readFileSync(factorySource, 'utf8')
  const factoryConsumer = join(consumerRoot, 'factory-consumer.ts')
  const factoryConfig = join(consumerRoot, 'tsconfig.factory.json')

  try {
    writeFileSync(
      factorySource,
      `export function createBadge(defaultLabel: string) {
	return function Badge(props: { label?: string }) @{
		<span>{props.label ?? defaultLabel}</span>
	}
}
`,
    )

    const factoryResult = spawnSync(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      { cwd: packageRoot, encoding: 'utf8' },
    )

    if (factoryResult.status === 0) {
      writeFileSync(
        factoryConsumer,
        `import { createBadge } from ${JSON.stringify(join(packageRoot, 'types/generated/Factory.js'))}
const Badge = createBadge('fallback')
Badge({ label: 'explicit' })
// @ts-expect-error factory component keeps its prop contract
Badge({ label: 42 })
`,
      )

      writeFileSync(
        factoryConfig,
        JSON.stringify(
          {
            compilerOptions: {
              strict: true,
              noEmit: true,
              module: 'esnext',
              moduleResolution: 'bundler',
              target: 'esnext',
              skipLibCheck: false,
            },
            files: ['factory-consumer.ts'],
          },
          null,
          2,
        ),
      )

      run(
        process.execPath,
        [join(root, 'node_modules/typescript/bin/tsc'), '--project', factoryConfig],
        consumerRoot,
      )
    } else {
      assert.match(factoryResult.stderr, /explicit declaration override/)
    }
  } finally {
    writeFileSync(factorySource, factoryOriginal)
    rmSync(factoryConsumer, { force: true })
    rmSync(factoryConfig, { force: true })
  }

  // Wildcard subpaths: every shipped source captured by the runtime pattern
  // emits a declaration; a platform variant of an unsuffixed sibling does
  // not — its subpath resolves to the contract's declaration.
  const wildcardFiles = ['foo.ts', 'foo.macos.ts', 'only.web.ts', 'orphan.ts'].map((name) =>
    join(packageRoot, 'src', name),
  )
  const declarationSidecar = join(packageRoot, 'src/Box.d.tsrx.ts')

  const wildcardConfigPath = join(packageRoot, 'tsrx-typegen.json')
  const wildcardPackagePath = join(packageRoot, 'package.json')
  const wildcardConfigOriginal = readFileSync(wildcardConfigPath, 'utf8')
  const wildcardPackageOriginal = readFileSync(wildcardPackagePath, 'utf8')

  try {
    for (const file of wildcardFiles) {
      writeFileSync(file, 'export const value = 1\n')
    }
    writeFileSync(declarationSidecar, 'export declare const value: number\n')

    const wildcardConfig = JSON.parse(wildcardConfigOriginal)

    wildcardConfig.targets.octane.entrypoints['./*'] = {
      source: 'src/index.ts',
    }

    writeFileSync(wildcardConfigPath, JSON.stringify(wildcardConfig, null, 2) + '\n')

    const wildcardPackage = JSON.parse(wildcardPackageOriginal)

    wildcardPackage.exports['./*'] = {
      types: './types/generated/*.d.ts',
      default: './src/*',
    }

    writeFileSync(wildcardPackagePath, JSON.stringify(wildcardPackage, null, 2) + '\n')

    run('bun', ['typegen'], packageRoot)
    for (const emitted of ['foo.d.ts', 'only.web.d.ts', 'orphan.d.ts']) {
      assert.ok(
        existsSync(join(packageRoot, 'types/generated', emitted)),
        `wildcard emit produced ${emitted}`,
      )
    }

    assert.ok(
      !existsSync(join(packageRoot, 'types/generated/foo.macos.d.ts')),
      'platform variant of an unsuffixed contract does not emit',
    )
    assert.ok(
      !existsSync(join(packageRoot, 'types/generated/Box.d.tsrx.d.ts')),
      'arbitrary-extension declaration sidecar does not emit',
    )

    run('bun', ['run', 'tsrx-typegen', '--pack-check'], packageRoot)
  } finally {
    writeFileSync(wildcardConfigPath, wildcardConfigOriginal)
    writeFileSync(wildcardPackagePath, wildcardPackageOriginal)
    for (const file of wildcardFiles) {
      rmSync(file, { force: true })
    }
    rmSync(declarationSidecar, { force: true })

    run('bun', ['typegen'], packageRoot)
  }

  // An output directory left by a pre-manifest generator is unmanaged: the
  // refusal names the recovery, and clearing the directory lets generation
  // record a fresh manifest.
  const manifestAside = join(temporary, 'pre-manifest-manifest.json')

  try {
    cpSync(outputManifest, manifestAside)
    rmSync(outputManifest)

    const preManifest = spawnSync(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      { cwd: packageRoot, encoding: 'utf8' },
    )

    assert.notEqual(preManifest.status, 0, 'pre-manifest output is not overwritten')
    assert.match(preManifest.stderr, /refusing to overwrite unmanaged declaration/)
    assert.match(preManifest.stderr, /predates ownership tracking/)

    rmSync(outputDir, { recursive: true, force: true })
    run(
      process.execPath,
      [join(root, 'packages/tsrx-typegen/src/cli.ts'), '--project', 'tsconfig.types.json'],
      packageRoot,
    )

    assert.ok(existsSync(outputManifest), 'regeneration records a fresh manifest')
  } finally {
    cpSync(manifestAside, outputManifest, { force: true })
  }

  console.log(
    'packed consumer: declarations resolve with plain TypeScript in bundler and NodeNext modes',
  )
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
