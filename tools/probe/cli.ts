// @ts-nocheck — .mjs→.ts port: annotations pending (transitional)
import { Console } from 'node:console'
import { randomUUID } from 'node:crypto'
import { parseArgs } from 'node:util'
import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { doctor } from './doctor.ts'
import { runTarget } from './runner.ts'
import { acquireCaseLock } from './lock.ts'
import { evidenceSource, recordProbeEvidence } from './evidence.ts'

const repo = fileURLToPath(new URL('../..', import.meta.url))

export function argumentsFor(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      target: { type: 'string' },
      targets: { type: 'string' },
      device: { type: 'string' },
      'ios-device': { type: 'string' },
      'android-device': { type: 'string' },
      deps: { type: 'string' },
      resources: { type: 'string' },
      'content-size': { type: 'string' },
      timeout: { type: 'string', default: '10000' },
      'startup-timeout': { type: 'string', default: '600000' },
      watch: { type: 'boolean', default: false },
      'fresh-process': { type: 'boolean', default: false },
      'no-utilities': { type: 'boolean', default: false },
      'record-evidence': { type: 'boolean', default: false },
      verbose: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h' },
    },
  })

  if (values.help || !positionals.length) {
    return { command: 'help' }
  }

  const command = positionals[0]

  if (command === 'doctor' && positionals.length === 1) {
    return { command }
  }

  if (command !== 'run' || positionals.length !== 2) {
    throw new Error('Use probe doctor or probe run <case>')
  }

  if (values.target && values.targets) {
    throw new Error('Use --target or --targets, not both')
  }

  const targets = [...new Set((values.targets ?? values.target ?? 'web').split(','))]

  if (targets.some((target) => !['web', 'ios', 'android', 'macos', 'linux'].includes(target))) {
    throw new Error('Supported targets: web, ios, android, macos, linux; Windows is excluded')
  }

  if (values.watch && targets.length !== 1) {
    throw new Error('--watch accepts one target at a time')
  }

  if (values['record-evidence'] && (values.watch || values.deps || values.resources || values['content-size'] || values['no-utilities'])) {
    throw new Error('--record-evidence requires a single run with the maintained case configuration')
  }

  if (values.device && targets.filter((target) => ['ios', 'android'].includes(target)).length > 1) {
    throw new Error('Use --ios-device and --android-device when selecting both mobile targets')
  }

  for (const key of ['timeout', 'startup-timeout']) {
    if (!Number.isSafeInteger(Number(values[key])) || Number(values[key]) <= 0) {
      throw new Error(`--${key} must be a positive number of milliseconds`)
    }
  }

  let contentSize
  if (values['content-size'] !== undefined) {
    const match = /^(\d+)x(\d+)$/.exec(values['content-size'])
    const width = Number(match?.[1])
    const height = Number(match?.[2])
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) {
      throw new Error('--content-size requires WIDTHxHEIGHT in positive logical units')
    }
    if (targets.some((target) => target !== 'web' && target !== 'macos')) {
      throw new Error('--content-size is supported on web and macOS')
    }
    contentSize = { width, height }
  }

  return {
    command,
    contentSize,
    case: resolve(positionals[1]),
    targets,
    device: values.device,
    devices: { ios: values['ios-device'], android: values['android-device'] },
    deps: values.deps ? values.deps.split(',').filter(Boolean) : [],
    resources: values.resources ? resolve(values.resources) : undefined,
    timeout: Number(values.timeout),
    startupTimeout: Number(values['startup-timeout']),
    watch: values.watch,
    freshProcess: values['fresh-process'],
    utilities: !values['no-utilities'],
    recordEvidence: values['record-evidence'],
    verbose: values.verbose,
  }
}

export async function main(argv = process.argv.slice(2)) {
  const args = argumentsFor(argv)

  if (args.command === 'help') {
    process.stdout.write(
      'Usage: bun run probe doctor\n       bun run probe run <case.ts|case.tsrx> [--target web|ios|android|macos|linux]\n       bun run probe run <case> --targets web,ios,android,macos,linux\nOptions: --watch --fresh-process --no-utilities --device ID --ios-device ID --android-device ID\n         --deps package,package --resources DIR --content-size WIDTHxHEIGHT --timeout MS --startup-timeout MS --verbose\n         --record-evidence (maintained signals case on a clean checkout)\n',
    )

    return
  }

  if (args.command === 'doctor') {
    process.stdout.write(JSON.stringify(await doctor(), null, 2) + '\n')
    return
  }

  await access(args.case)
  const source = args.recordEvidence ? evidenceSource(repo, args.case) : undefined

  const abort = new AbortController()
  const stop = () => abort.abort()

  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)

  const results = []
  let failed = false
  const report = (result) => {
    failed ||= result.status !== 'pass'
    if (!args.watch) {
      results.push(result)
    }

    if (args.watch) {
      process.stdout.write(JSON.stringify(result) + '\n')
    }
  }

  try {
    for (const target of args.targets) {
      if (abort.signal.aborted) {
        break
      }

      process.stderr.write(`[probe] ${target}: preparing isolated case\n`)
      try {
        const release = await acquireCaseLock(target, args.case)

        try {
          let outcome

          do {
            outcome = await runTarget(target, args, report, abort.signal)
          } while (outcome.restart && !abort.signal.aborted)
        } finally {
          await release()
        }
      } catch (error) {
        report({
          schema: 1,
          runId: randomUUID(),
          host: null,
          device: null,
          assertions: [],
          measurements: {},
          case: args.case,
          target,
          status: error.unavailable ? 'unavailable' : 'fail',
          errors: [{ message: error.message }],
        })
      }
    }
  } finally {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
  }

  if (!args.watch) {
    const output = { schema: 1, results }
    if (source && !abort.signal.aborted) {
      if (source.commit !== evidenceSource(repo, args.case).commit) {
        throw new Error('Checkout revision changed during the probe')
      }
      output.evidence = results.map((result) => recordProbeEvidence(repo, source, result))
    }
    process.stdout.write(JSON.stringify(output, null, 2) + '\n')
  }

  if (abort.signal.aborted) {
    process.exitCode = 130
  } else if (failed) {
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  globalThis.console = new Console({ stdout: process.stderr, stderr: process.stderr })
  main().catch((error) => {
    process.stderr.write(error.message + '\n')
    process.exitCode = 1
  })
}
