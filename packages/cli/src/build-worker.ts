// Explicit project-toolchain operations. No CLI selection or orchestration.
import {
  readFileSync,
  writeFileSync,
  statSync,
  realpathSync,
  existsSync,
  lstatSync,
  readdirSync,
} from 'node:fs'

import { resolve, join, relative, dirname, sep, basename } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { Console } from 'node:console'
import { srcUrl } from './env.ts'

const protocol = 'octane-build-worker'
const version = 1
function projectViteEntry(): string {
  let current = process.cwd()

  for (;;) {
    const packageRoot = join(current, 'node_modules/vite')

    if (existsSync(join(packageRoot, 'package.json'))) {
      const require = createRequire(join(current, 'package.json'))
      const entry = realpathSync(require.resolve('vite'))

      if (!entry.startsWith(realpathSync(packageRoot) + sep)) {
        throw new Error('Vite must resolve from the selected project')
      }

      return entry
    }

    const parent = dirname(current)

    if (parent === current) {
      throw new Error('Install vite in the selected project (for example: bun add --dev vite).')
    }

    current = parent
  }
}

const [, , requestFile, resultFile] = process.argv

if (!requestFile || !resultFile) {
  throw new Error('Usage: node build-worker.js REQUEST.json RESULT.json')
}

// Libraries/loaders may log. Results travel separately from diagnostics.
globalThis.console = new Console({ stdout: process.stderr, stderr: process.stderr })

let id: unknown = null
let file: string | undefined
let service = false
const warnings: string[] = []

try {
  if (statSync(requestFile).size > 64 * 1024 * 1024) {
    throw new Error('Worker request exceeds 64 MiB')
  }

  const request = JSON.parse(readFileSync(requestFile, 'utf8'))

  id = request.id
  if (request.protocol !== protocol || request.version !== version || typeof id !== 'string') {
    throw new Error('Unsupported build worker protocol')
  }

  if (
    typeof request.project !== 'string' ||
    realpathSync(request.project) !== realpathSync(process.cwd())
  ) {
    throw new Error('Worker project must match the selected working directory')
  }

  let data: unknown

  if (['add-targets', 'add-plan', 'add-install'].includes(request.operation)) {
    const { addOperation } = await import('./add-worker.ts')

    data = await addOperation(request)
  } else if (request.operation === 'workshop-build') {
    const { workshopBuildOperation } = await import('./workshop-worker.ts')

    data = await workshopBuildOperation(request)
  } else if (request.operation === 'workshop-dev') {
    service = true

    const { workshopService } = await import('./workshop-worker.ts')

    data = await workshopService(request, requestFile, resultFile)
  } else if (request.operation === 'devtools-desktop') {
    service = true

    const { devtoolsDesktopService } = await import('./devtools-worker.ts')

    data = await devtoolsDesktopService(request, requestFile, resultFile)
  } else if (request.operation === 'devtools-web') {
    const { devtoolsWebOperation } = await import('./devtools-worker.ts')

    data = await devtoolsWebOperation(request)
  } else if (request.operation === 'workshop-init-plan') {
    const { workshopInitPlan } = await import('./workshop-worker.ts')

    data = await workshopInitPlan(request)
  } else if (['workshop-list', 'workshop-doctor'].includes(request.operation)) {
    const { workshopInspection } = await import('./workshop-worker.ts')

    data = await workshopInspection(request)
  } else if (request.operation === 'fonts-plan') {
    const { fontOperation } = await import('./fonts-worker.ts')

    data = await fontOperation(request, requestFile)
  } else if (request.operation === 'updates-check') {
    const { checkUpdatesDependencies } = await import('./updates-worker.ts')

    data = checkUpdatesDependencies()
  } else if (request.operation === 'route-plan') {
    const { planRoutes } = await import('./route-generator.ts')

    for (const key of ['directory', 'output']) {
      if (request[key] !== undefined && typeof request[key] !== 'string') {
        throw new Error(`Expected ${key} string`)
      }
    }

    if (typeof request.bake !== 'boolean') {
      throw new Error('Expected bake boolean')
    }

    if (
      request.variants !== undefined &&
      (!Array.isArray(request.variants) ||
        !request.variants.every((variant) => typeof variant === 'string'))
    ) {
      throw new Error('Expected route variants array')
    }

    const plan = await planRoutes(process.cwd(), request.directory, request.output, {
      bake: request.bake,
      variants: request.variants,
      onWarn: (message) => warnings.push(message),
      onSource: (source) => {
        file = source
      },
    })

    data = {
      version: 2,
      count: plan.count,
      outputs: [...plan.outputs].map(([file, source]) => ({ file, source })),
    }
  } else if (
    ['upgrade-plan', 'upgrade-apply', 'upgrade-install', 'upgrade-verify'].includes(
      request.operation,
    )
  ) {
    const { upgradeOperation } = await import('./upgrade-worker.ts')

    data = upgradeOperation(request)
  } else if (request.operation === 'doctor') {
    const platform = request.macosReport

    if (platform !== null && platform !== undefined) {
      if (
        platform.version !== 1 ||
        typeof platform.root !== 'string' ||
        realpathSync(platform.root) !== realpathSync(process.cwd()) ||
        !Array.isArray(platform.rows) ||
        platform.rows.length > 512 ||
        !platform.rows.every(
          (row) =>
            row &&
            typeof row.name === 'string' &&
            typeof row.ok === 'boolean' &&
            (row.detail === undefined || typeof row.detail === 'string') &&
            (row.hint === undefined || typeof row.hint === 'string'),
        )
      ) {
        throw new Error('Invalid selected-project macOS diagnostic report')
      }
    }

    const { inspectDoctor } = await import('./doctor-checks.ts')
    const report = await inspectDoctor({
      macosChecks: async () => {
        // Curated CLI workers have no platform payload. The native caller
        // supplies observations from the separately installed platform worker.
        if (!platform) {
          throw new Error('Install or update @octane-xplat/macos-build for macOS diagnostics')
        }

        return platform.rows
      },
    })

    data = { version: 1, root: realpathSync(process.cwd()), ...report }
  } else if (request.operation === 'patches-check' || request.operation === 'patches-apply') {
    if (
      request.packageManager !== null &&
      request.packageManager !== undefined &&
      !['bun', 'pnpm'].includes(request.packageManager)
    ) {
      throw new Error('Expected bun or pnpm package manager')
    }

    const { packageManagerRoot, packageManagerFor } = await import('./package-manager.ts')
    const root = realpathSync(packageManagerRoot(process.cwd()))
    const manager = packageManagerFor(process.cwd(), request.packageManager ?? undefined)

    if (
      typeof request.workspaceRoot !== 'string' ||
      root !== realpathSync(request.workspaceRoot) ||
      manager !== request.expectedManager
    ) {
      throw new Error('Patch workspace or package manager changed; retry the operation')
    }

    const { inspectPatches, applyPatches, patchStateDetail, canonicalPatchesDir } =
      await import('./patches.ts')

    if (!existsSync(join(canonicalPatchesDir, 'manifest.json'))) {
      throw new Error(
        "Update the selected project's @octane-xplat/cli: canonical patch assets are missing",
      )
    }

    if (request.operation === 'patches-check') {
      data = {
        version: 1,
        root,
        manager,
        rows: inspectPatches(process.cwd(), { packageManager: manager }).map((row) => ({
          ...row,
          detail: patchStateDetail(row.state),
        })),
      }
    } else {
      if (typeof request.force !== 'boolean') {
        throw new Error('Expected force boolean')
      }

      // The canonical package-management helper owns YAML/comments and patch
      // selection. The native caller owns scope preflight, leases and lifecycle.
      data = {
        version: 1,
        root,
        manager,
        report: applyPatches(process.cwd(), { force: request.force, packageManager: manager }),
      }
    }
  } else if (request.operation === 'linux-package') {
    if (!['darwin', 'linux'].includes(process.platform)) {
      throw new Error('Linux packaging requires a POSIX build host')
    }

    const stage = request.stagingRoot
    const release = join(process.cwd(), 'dist/linux')

    if (
      typeof stage !== 'string' ||
      !lstatSync(stage).isDirectory() ||
      dirname(realpathSync(stage)) !== realpathSync(release) ||
      !basename(stage).startsWith('.xplat-linux-') ||
      readdirSync(stage).length
    ) {
      throw new Error('Expected an empty native-owned Linux staging directory')
    }

    const { packageLinux } = await import('./linux/package.ts')

    data = await packageLinux(process.cwd(), { stagingRoot: stage, publish: false, gtkRuntimeRoot: process.env.XPLAT_GTK_RUNTIME_PAYLOAD })
  } else if (request.operation === 'fmt-plan') {
    if (
      !Array.isArray(request.inputs) ||
      !request.inputs.every((value: unknown) => typeof value === 'string')
    ) {
      throw new Error('fmt-plan requires input paths')
    }

    if (
      request.stdin !== null &&
      (!request.stdin ||
        typeof request.stdin.path !== 'string' ||
        typeof request.stdin.source !== 'string')
    ) {
      throw new Error('fmt-plan requires null or text stdin')
    }

    const { planFormat } = await import('./fmt-plan.ts')

    data = await planFormat(process.cwd(), request.inputs, request.stdin, async () => {
      const { resolveProjectTool } = await import('./package-root.ts')
      const entry = resolveProjectTool(process.cwd(), '@octane-xplat/fmt')

      if (!entry) {
        throw new Error(
          'Install @octane-xplat/fmt in the selected project (bun add --dev @octane-xplat/fmt).',
        )
      }

      const { createFormatter } = await import(pathToFileURL(entry).href)

      return createFormatter({ cwd: process.cwd() })
    })
  } else if (request.operation === 'typecheck-config') {
    // Program expansion is the compiler's existing Node/JSONC/glob contract.
    // Its disposable cache writes stay with that engine; CLI process ownership
    // and source/artifact publication do not move into this worker.
    const { loadEnvManifest, expandEnvPrograms } = await import('./tsconfig-envs.ts')
    const project = process.cwd()
    const loaded = loadEnvManifest(project)
    const configs = ['tsconfig.json']
      .filter((name) => existsSync(join(project, name)))
      .map((name) => join(project, name))

    if (loaded) {
      const declared = loaded.manifest.environments
      const required = [
        ...(['native', 'ios', 'android', 'windows'].some((name) => declared[name])
          ? ['native']
          : []),
        ...(declared.macos ? ['macos'] : []),
      ]

      const roots = [
        fileURLToPath(srcUrl(import.meta.url, '')),
        fileURLToPath(new URL('.', import.meta.url)),
      ]

      const ambientRoot = roots.find((root) =>
        required.every((name) => existsSync(join(root, 'typecheck-globals', name + '.d.ts'))),
      )

      if (!ambientRoot) {
        throw new Error(
          "Update the project's @octane-xplat/cli: required typecheck declarations are missing",
        )
      }

      configs.push(
        ...expandEnvPrograms(project, loaded, { ambientRoot }).map((program) => program.configPath),
      )
    } else if (existsSync(join(project, 'tsconfig.native.json'))) {
      configs.push(join(project, 'tsconfig.native.json'))
    }

    data = { version: 1, configs }
  } else if (request.operation === 'route-analyze') {
    const { routeSourceMetadata } = await import('./route-source.ts')

    if (!Array.isArray(request.files)) {
      throw new Error('route-analyze requires files')
    }

    data = request.files.map((entry: { file: string; source: string }) => {
      if (typeof entry.file !== 'string' || typeof entry.source !== 'string') {
        throw new Error('Expected route source strings')
      }

      file = entry.file
      return {
        file,
        sha256: createHash('sha256').update(entry.source).digest('hex'),
        metadata: routeSourceMetadata(entry.source, file),
      }
    })
  } else if (request.operation === 'route-bake') {
    const { assertRouteDataJson } = await import('./route-data.ts')

    if (!Array.isArray(request.loaders) || !Array.isArray(request.markdown)) {
      throw new Error('route-bake requires loaders and markdown arrays')
    }

    const { mdToDoc } = await import('./markdown.ts')
    const result: Record<string, unknown> = Object.create(null)

    for (const entry of request.markdown) {
      if (
        typeof entry.name !== 'string' ||
        typeof entry.file !== 'string' ||
        typeof entry.source !== 'string'
      ) {
        throw new Error('Expected Markdown source strings')
      }

      file = entry.file

      const value = mdToDoc(entry.source)

      assertRouteDataJson(value, entry.name, entry.file)
      result[entry.name] = value
    }

    if (request.loaders.length) {
      const vite = await import(pathToFileURL(projectViteEntry()).href)
      const server = await vite.createServer({
        root: process.cwd(),
        configFile: false,
        logLevel: 'silent',
        server: { middlewareMode: true },
        appType: 'custom',
      })

      try {
        for (const entry of request.loaders) {
          if (typeof entry.name !== 'string' || typeof entry.file !== 'string') {
            throw new Error('Expected loader references')
          }

          file = entry.file

          const module = await server.ssrLoadModule(resolve(process.cwd(), entry.file))
          const loader = module?.loader ?? module?.default

          if (typeof loader !== 'function') {
            throw new Error(
              `baked route '${entry.name}' — ${relative(process.cwd(), resolve(entry.file))} must export a 'loader' function`,
            )
          }

          const value = await loader({})

          assertRouteDataJson(value, entry.name, entry.file)
          result[entry.name] = value
        }
      } finally {
        await server.close()
      }
    }

    data = result
  } else if (request.operation === 'action-validate') {
    if (!['input', 'output'].includes(request.phase)) {
      throw new Error('Expected action validation phase')
    }

    // Action field contracts specify JavaScript RegExp/default semantics. Keep
    // one validator with the app/reference; this worker performs no invocation.
    const {
      validateActionDeclaration,
      validateActionInput,
      validateActionOutput,
      actionAvailability,
      DEV_ACTIONS_DEFAULT_TIMEOUT_MS,
      DEV_ACTIONS_MAX_TIMEOUT_MS,
    } = await import('./mcp/contracts/actions.ts')

    const declaration = validateActionDeclaration(request.action)
    let policy

    if (request.includePolicy === true && declaration.length === 0) {
      const action = request.action
      const availability = actionAvailability(action, request.platform)
      const inapplicable =
        action.availability?.platforms !== undefined &&
        !action.availability.platforms.includes(request.platform)

      policy = {
        allowed: availability.ready || (!inapplicable && Boolean(action.availability?.route)),
        reason: availability.reason ?? '',
        externalEffects: Boolean(action.effects?.externalEffects),
        serialized: action.execution?.concurrency !== 'overlap',
        cancellable: Boolean(action.execution?.cancellable),
        timeoutMs: Math.min(
          action.execution?.timeoutMs ?? DEV_ACTIONS_DEFAULT_TIMEOUT_MS,
          DEV_ACTIONS_MAX_TIMEOUT_MS,
        ),
      }
    }

    data = {
      declaration,
      ...(request.includePolicy === true ? { policy } : {}),
      checked: declaration.length
        ? null
        : request.phase === 'input'
          ? validateActionInput(request.action.input, request.value)
          : validateActionOutput(request.action.result, request.value),
    }
  } else {
    throw new Error(`Unsupported build operation: ${String(request.operation)}`)
  }

  writeFileSync(resultFile, JSON.stringify({ protocol, version, id, ok: true, data, warnings }))
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)

  console.error(`${file ? `${file}: ` : ''}${message}`)
  writeFileSync(
    resultFile,
    JSON.stringify({
      protocol,
      version,
      id,
      ok: false,
      warnings,
      error: { code: 'build-operation-failed', message, file },
    }),
  )

  process.exitCode = 1
  // Failed service engines may still own active watchers. The native owner reaps
  // their group before removing private state, including after this forced exit.
  if (service) {
    setImmediate(() => process.exit(1))
  }
}
