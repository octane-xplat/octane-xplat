import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { createMacOSConfig } from '../../../apps/harness/macos/vite.shared.mjs'
import { macOSExecutable } from '../../../packages/cli/src/macos/executables.ts'
import {
  hostBundle,
  macOSHostArch,
  validateHostBundle,
} from '../../../packages/cli/src/macos/jsc-host/runtime.ts'
import { writeHostBootstrap } from './host-bootstrap.mts'
import './fail-fast.mts'

const appRoot = fileURLToPath(new URL('..', import.meta.url))
const scratch = fileURLToPath(new URL('../../../research', import.meta.url))
const entry = fileURLToPath(new URL('fixtures/sticky-flex-resize/main.macos.tsrx', import.meta.url))
await mkdir(scratch, { recursive: true })
const directory = await mkdtemp(join(scratch, 'macos-sticky-flex-resize-'))
try {
  const bootstrap = await writeHostBootstrap(directory)
  const config = await createMacOSConfig({
    packaged: true,
    bamboo: false,
    rules: [{ include: '**/*.{tsx,tsrx}', renderer: 'macos' }],
  })({ mode: 'production' })
  await build({
    ...config,
    configFile: false,
    logLevel: 'error',
    build: {
      ...config.build,
      outDir: directory,
      emptyOutDir: false,
      lib: { entry, formats: ['cjs'], fileName: 'fixture' },
    },
  })

  const bundle = join(directory, 'fixture.cjs')
  await validateHostBundle(bundle, appRoot)
  const result = spawnSync(
    await macOSExecutable(appRoot, 'macos/host'),
    [
      join(hostBundle, 'NativeScript.framework/Versions/A/NativeScript'),
      bundle,
      join(hostBundle, `metadata.macos.${macOSHostArch()}.nsmd`),
      bootstrap,
    ],
    {
      cwd: directory,
      env: { ...process.env, OCTANE_MACOS_BACKGROUND: '1' },
      encoding: 'utf8',
      timeout: 15_000,
    },
  )
  const output = result.stdout + result.stderr
  assert.ifError(result.error)
  assert.equal(result.status, 0, output)
  assert.doesNotMatch(output, /STICKY_FLEX_RESIZE_ERROR|uncaught render error/)
  const report = output.match(/^STICKY_FLEX_RESIZE (.+)$/m)
  assert.ok(report, output)
  console.log(report[0])
  const controls = JSON.parse(report[1])
  assert.deepEqual(
    controls.map(({ mode }) => mode),
    ['stable-narrow', 'mount-before-resize', 'mount-after-resize', 'mount-after-delay'],
  )
  for (const { mode, active, startingSize, size, issues, frames } of controls) {
    assert.equal(active, false, mode)
    assert.deepEqual(
      startingSize,
      mode === 'stable-narrow' ? { width: 390, height: 760 } : { width: 1440, height: 900 },
      mode,
    )
    assert.deepEqual(size, { width: 390, height: 760 }, mode)
    assert.deepEqual(issues, [], mode)
    for (const id of ['toolbar', 'actions', 'group', 'status', 'stop']) {
      assert.ok(frames[id]?.width > 0 && frames[id]?.height > 0, `${mode}: ${id} has no layout box`)
    }
    assert.deepEqual(
      frames,
      controls[0].frames,
      `${mode}: geometry differs from settled narrow layout`,
    )
  }
} finally {
  await rm(directory, { recursive: true, force: true })
}
