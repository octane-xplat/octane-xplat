import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'

import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { build } from 'vite'
import { macos } from '../../cli/src/macos/vite.ts'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(packageRoot, '../..')
const temporary = mkdtempSync(join(tmpdir(), 'octane-xplat-canvas-consumer-'))
const packOutput = join(temporary, 'pack')
const extractedRoot = join(temporary, 'extracted')

mkdirSync(packOutput)
mkdirSync(extractedRoot)

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

  if (result.stdout) {
    process.stdout.write(result.stdout)
  }

  if (result.stderr) {
    process.stderr.write(result.stderr)
  }

  if (result.error) {
    throw result.error
  }

  if (result.status !== 0) {
    throw new Error(`${command} exited with ${result.status}`)
  }
}

// Deps the consumer needs in scope — the package's declared dependencies and
// peers plus the renderer's jsx-runtime source.
const dependencies = [
  'octane',
  '@octane-xplat/nativescript-octane',
  '@nativescript/core',
  '@nativescript/types',
  '@nativescript/canvas',
  '@nativescript/font-manager',
  '@octane-xplat/macos-appkit',
  '@octanejs/vite-plugin',
]

const consumers = {
  web: `import { Canvas, Canvas2D, getGPU, type CanvasProps } from '@octane-xplat/canvas'
const props: CanvasProps = { context: '2d', width: 320, height: 200 }
const canvas = <Canvas {...props} />
// @ts-expect-error context follows the published union
const badContext = <Canvas context="3d" />
const surface = <Canvas2D width={64} height={64} onReady={ready => ready?.present([])} />
void surface
void canvas
void badContext
void getGPU
`,
  native: `import { Canvas, Canvas2D, getGPU, type CanvasProps } from '@octane-xplat/canvas'
const canvas = <Canvas context="webgl" onReady={() => {}} />
// @ts-expect-error context follows the published union
const badContext = <Canvas context="3d" />
const surface = <Canvas2D width={64} height={64} onReady={ready => ready?.present([])} />
void surface
void canvas
void badContext
void getGPU
`,
  gtk: `import { Canvas, Canvas2D, getGPU, type CanvasReady } from '@octane-xplat/canvas'
const canvas = <Canvas context="webgpu" width={320} height={200}
  onReady={({ canvas, context }: CanvasReady) => void (context || canvas.getContext('webgpu'))} />
// @ts-expect-error context follows the published union on GTK too
const badContext = <Canvas context="3d" />
const surface = <Canvas2D width={64} height={64} onReady={ready => ready?.present([])} />
void surface
void canvas
void badContext
void getGPU
`,
  macos: `import { Canvas, Canvas2D, getGPU, type CanvasProps, type CanvasReady } from '@octane-xplat/canvas'
const props: CanvasProps = { context: '2d', width: 320, height: 200,
  onReady: ({ canvas, context }: CanvasReady) => {
    const acquired = context ?? canvas.getContext('2d')
    if (acquired) acquired.fillRect(0, 0, 20, 20)
  }
}
const canvas = <Canvas {...props} />
// @ts-expect-error context follows the published union on macOS too
const badContext = <Canvas context="3d" />
const surface = <Canvas2D width={64} height={64} onReady={ready => ready?.present([])} />
void surface
void canvas
void badContext
void getGPU
`,
}

const extraFiles = {}

// Mirrors the create template's per-target tsconfig: suffix typing selects
// .web/.mobile/.ios/.android/.macos declaration variants, `types` scopes the
// ambient globals, and skipLibCheck stays on — NativeScript's third-party
// ambient declarations carry upstream lib conflicts.
const targetConfig = {
  web: {
    jsxImportSource: 'octane',
    moduleSuffixes: ['.web', ''],
    customConditions: ['web'],
    types: [],
  },
  native: {
    jsxImportSource: 'octane',
    moduleSuffixes: ['.ios', '.android', '.mobile', ''],
    customConditions: ['native'],
    types: ['@nativescript/types'],
  },
  gtk: {
    jsxImportSource: 'octane',
    moduleSuffixes: ['.gtk', ''],
    customConditions: ['gtk', 'native'],
    types: [],
  },
  macos: {
    jsxImportSource: 'octane',
    moduleSuffixes: ['.macos', ''],
    customConditions: ['macos', 'native'],
    types: [],
  },
}

function typecheck(packagePath, target, mode, exportMapIndex) {
  const consumerRoot = join(temporary, `map-${exportMapIndex}-${target}-${mode.name}`)
  const modules = join(consumerRoot, 'node_modules')
  const packageLink = join(modules, '@octane-xplat/canvas')

  mkdirSync(dirname(packageLink), { recursive: true })
  cpSync(packagePath, packageLink, { recursive: true })
  for (const dependency of dependencies) {
    const source = join(packageRoot, 'node_modules', dependency)
    const fallback = join(repoRoot, 'node_modules', dependency)
    const resolved = existsSync(source) ? source : existsSync(fallback) ? fallback : null

    if (!resolved) {
      continue
    }

    const targetPath = join(modules, dependency)

    mkdirSync(dirname(targetPath), { recursive: true })
    symlinkSync(resolved, targetPath, 'dir')
  }

  // ESM consumer — NodeNext treats extensionless .tsx as CJS without it,
  // which would let an ESM-only package slip type checks its runtime
  // resolution can't satisfy.
  writeFileSync(
    join(consumerRoot, 'package.json'),
    JSON.stringify({ name: `consumer-${exportMapIndex}-${target}-${mode.name}`, type: 'module' }),
  )

  writeFileSync(join(consumerRoot, 'consumer.tsx'), consumers[target])
  for (const [name, contents] of Object.entries(extraFiles)) {
    writeFileSync(join(consumerRoot, name), contents)
  }

  const config = targetConfig[target]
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
          jsx: 'react-jsx',
          jsxImportSource: config.jsxImportSource,
          moduleSuffixes: config.moduleSuffixes,
          customConditions: config.customConditions,
          types: config.types.filter((name) => {
            const segments = name.split('/')
            const pkg = name.startsWith('@') ? segments.slice(0, 2) : segments.slice(0, 1)

            return existsSync(join(modules, ...pkg, 'package.json'))
          }),
          skipLibCheck: true,
        },
        files: ['consumer.tsx', ...Object.keys(extraFiles)],
      },
      null,
      2,
    ),
  )

  run(
    process.execPath,
    [join(repoRoot, 'node_modules/typescript/bin/tsc'), '--project', configPath],
    consumerRoot,
  )

  return consumerRoot
}

async function checkMacOSResolution(root, expectedEntry) {
  writeFileSync(
    join(root, 'drawing.tsx'),
    `
import { Canvas, Canvas2D, getGPU } from '@octane-xplat/canvas'
export function Drawing() {
  return <Canvas context="webgpu" onReady={({ canvas, context }) => {
    if (!context || !getGPU()) return
    void canvas
  }} />
}
export { Canvas2D, getGPU }
`,
  )

  // Use the actual CLI preset: `macos` must beat the mobile `native` export.
  const config = await macos(
    { mode: 'production' },
    {
      root,
      packaged: false,
      entry: 'drawing.tsx',
    },
  )

  const loaded = []

  config.plugins.push({
    name: 'canvas-no-mobile-imports',
    resolveId(id) {
      assert.ok(!id.startsWith('@nativescript/canvas'), `unsafe macOS import: ${id}`)
    },
    load(id) {
      loaded.push(id)
    },
  })

  await build({
    ...config,
    configFile: false,
    logLevel: 'error',
    build: { ...config.build, write: false, minify: false },
  })

  assert.ok(
    loaded.some((id) => id.endsWith(expectedEntry)),
    `resolved ${expectedEntry}`,
  )

  assert.ok(
    !loaded.some((id) => id.includes('/dist/native/') || id.endsWith('/src/gpu.ts')),
    'AppKit bundle excludes the mobile Canvas/GPU implementation',
  )
}

async function checkWindowsGPU(root) {
  const entry = join(root, 'windows-gpu.ts')
  writeFileSync(entry, "export { getGPU } from '@octane-xplat/canvas'\n")
  const gpuModule = '\0test-native-canvas'
  const result = await build({
    root,
    configFile: false,
    logLevel: 'error',
    resolve: { conditions: ['native'], extensions: ['.windows.ts', '.ts', '.js'] },
    plugins: [
      {
        name: 'test-native-canvas',
        enforce: 'pre',
        resolveId: (id) => (id === '@nativescript/canvas' ? gpuModule : null),
        load: (id) => (id === gpuModule ? 'export class GPU {}' : null),
      },
    ],
    build: {
      write: false,
      lib: { entry, formats: ['cjs'], fileName: 'windows-gpu' },
      rollupOptions: {
        external: (id) => id.endsWith('.tsrx'),
        treeshake: { moduleSideEffects: 'no-external' },
      },
    },
  })
  const chunks = (Array.isArray(result) ? result : [result]).flatMap(({ output }) => output ?? [])
  const entryChunk = chunks.find((chunk) => chunk.type === 'chunk' && chunk.isEntry)
  assert.ok(entryChunk)

  const module = { exports: {} }
  const navigator = {}
  runInNewContext(entryChunk.code, { module, exports: module.exports, navigator })
  const { getGPU } = module.exports
  const gpu = getGPU()
  assert.equal(gpu, getGPU(), 'Windows package exports one GPU instance')
  assert.equal(gpu, navigator.gpu, 'Windows Canvas reads the same instance through navigator.gpu')
}

try {
  run('bun', ['pm', 'pack', '--destination', packOutput], packageRoot)

  const tarballs = readdirSync(packOutput).filter((name) => name.endsWith('.tgz'))

  assert.equal(tarballs.length, 1, 'bun pm pack produces one tarball')
  run('tar', ['-xzf', join(packOutput, tarballs[0]), '-C', extractedRoot], temporary)

  const packedRoot = join(extractedRoot, 'package')
  const packedManifest = JSON.parse(readFileSync(join(packedRoot, 'package.json'), 'utf8'))
  const workspaceManifest = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'))

  assert.equal(
    packedManifest.exports['.'].macos,
    './src/index.macos.ts',
    'bun pm pack retains the published macOS entry',
  )
  assert.equal(packedManifest.exports['.'].gtk, './src/index.gtk.ts')
  assert.ok(existsSync(join(packedRoot, 'platforms/linux/fontmanager.bin')))

  const exportMaps = [
    workspaceManifest.exports,
    workspaceManifest.publishConfig?.exports ?? packedManifest.exports,
  ]

  const uniqueExportMaps = exportMaps.filter(
    (exportsMap, index) =>
      exportsMap &&
      exportMaps.findIndex(
        (candidate) => JSON.stringify(candidate) === JSON.stringify(exportsMap),
      ) === index,
  )

  for (const [index, exportsMap] of uniqueExportMaps.entries()) {
    const consumerPackage = join(temporary, `package-${index}`)

    cpSync(packedRoot, consumerPackage, { recursive: true })

    const consumerManifestPath = join(consumerPackage, 'package.json')
    const consumerManifest = JSON.parse(readFileSync(consumerManifestPath, 'utf8'))

    consumerManifest.exports = exportsMap
    writeFileSync(consumerManifestPath, `${JSON.stringify(consumerManifest, null, 2)}\n`)

    for (const target of Object.keys(consumers)) {
      // Subpath exports absent from a map (e.g. ./macos only exists in the
      // workspace map) cannot resolve — skip that lane for that map.
      const targetSubpaths = targetConfig[target].subpaths ?? ['.']

      if (!targetSubpaths.every((subpath) => exportsMap[subpath])) {
        continue
      }

      for (const mode of [
        {
          name: 'bundler',
          module: 'esnext',
          moduleResolution: 'bundler',
        },
        {
          name: 'nodenext',
          module: 'nodenext',
          moduleResolution: 'nodenext',
        },
      ]) {
        const root = typecheck(consumerPackage, target, mode, index)

        if (target === 'macos' && mode.name === 'bundler') {
          await checkMacOSResolution(root, exportsMap['.'].macos.slice(1))
        }
        if (target === 'native' && mode.name === 'bundler') {
          await checkWindowsGPU(root)
        }
      }
    }
  }

  console.log(
    'canvas packed consumer: web/native/macos/gtk types, AppKit resolution, and Windows GPU singleton passed',
  )
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
