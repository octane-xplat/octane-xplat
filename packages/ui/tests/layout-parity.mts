import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { compareLayout } from '@octane-xplat/platform/layout-comparison'

const root = fileURLToPath(new URL('../../..', import.meta.url))
const cli = fileURLToPath(new URL('../../../tools/probe/cli.ts', import.meta.url))
const run = spawnSync(
  process.execPath,
  [
    cli,
    'run',
    'packages/ui/tests/fixtures/page-layout/parity.tsrx',
    '--targets',
    'web,macos',
    '--content-size',
    '640x420',
    '--deps',
    '@octane-xplat/platform',
  ],
  { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
)

if (run.error) {
  throw run.error
}
if (run.status !== 0) {
  process.stdout.write(run.stdout)
  process.exit(run.status ?? 1)
}

const evidence: { results: { target: string; measurements: { layout?: unknown } }[] } = JSON.parse(
  run.stdout,
)
const web = evidence.results.find(({ target }) => target === 'web')?.measurements.layout
const macos = evidence.results.find(({ target }) => target === 'macos')?.measurements.layout
const comparison = compareLayout(web, macos, {
  first: { frame: 'exact' },
  second: { frame: 'exact' },
})
process.stdout.write(JSON.stringify({ web, macos, comparison }, null, 2) + '\n')
process.exitCode = comparison.status === 'pass' ? 0 : 1
