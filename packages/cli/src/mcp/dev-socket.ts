import type { IncomingMessage } from 'node:http'
import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite'
import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createInlineDevtools } from './devtools-inline.web.ts'
import { installDevtoolsShortcuts } from './devtools-shortcuts.web.ts'
import { createDevStackResolver } from './dev-stack.ts'
import { installDevInspector } from '../dev-inspector.web.ts'
import { inspectDOM } from './inspection/dom.web.ts'
import { browserLogScript } from '../dev-log-client.web.ts'
import { formatBrowserLogBatch } from '../dev-log-server.ts'

type DevLogRecord = { level: string; line: string; at: string }
type DevBackend = {
  sendToPanels(data: unknown, panel?: string): boolean
  subscribe(
    listener: (message: { from: 'panel'; panel: string; data: { type?: string } }) => void,
  ): () => void
  close(): void
} | null

const SHORTCUTS_MODULE = 'virtual:xplat-devtools-shortcuts'
const SHORTCUTS_URL = '/@id/__x00__' + SHORTCUTS_MODULE
const DEV_LOG_CHANNEL = 'xplat-logs'
const DEV_LOG_RECENT_MAX = 256

// The devtools backend client ships in @octane-xplat/devtools, which cannot
// be a static dependency here (cli ↔ platform ↔ devtools would cycle in the
// workspace graph). Resolve it from the project like the workshop engine
// exports; absent installs simply get no xplat-logs backend.
async function loadDevBackend(project: string): Promise<DevBackend> {
  try {
    const require = createRequire(join(project, 'package.json'))
    const entry = realpathSync(require.resolve('@octane-xplat/devtools/backend'))
    const api = (await import(pathToFileURL(entry).href)) as {
      connectDevBackend?: (channel: string) => DevBackend
    }

    return api.connectDevBackend?.(DEV_LOG_CHANNEL) ?? null
  } catch {
    return null
  }
}

// Explicit Go foreground dev owns this channel. Only an app/target credential
// enters generated code; it cannot authenticate the CLI's private HTTP API.
export function nativeDevSocketPlugin({
  deviceRelay = false,
  browserShortcuts = false,
}: { deviceRelay?: boolean; browserShortcuts?: boolean } = {}): Plugin | null {
  const source = process.env.XPLAT_DEV_APP_BRIDGE

  if (!source) {
    return null
  }

  if (source.length > 8192) {
    throw new Error('Invalid native app bridge configuration')
  }

  let bridge

  try {
    bridge = JSON.parse(source)
  } catch {
    throw new Error('Invalid native app bridge JSON')
  }

  const endpoint = new URL(bridge.socket)

  if (
    bridge.protocol !== 'octane-app-debug' ||
    bridge.version !== 1 ||
    endpoint.protocol !== 'ws:' ||
    endpoint.hostname !== '127.0.0.1' ||
    !endpoint.port ||
    endpoint.pathname !== '/app' ||
    endpoint.username ||
    endpoint.password ||
    endpoint.hash ||
    !/^[a-f0-9]{32}$/.test(bridge.instanceId) ||
    !/^[a-f0-9]{64}$/.test(bridge.token) ||
    typeof bridge.targetId !== 'string' ||
    !bridge.targetId ||
    endpoint.searchParams.get('instance') !== bridge.instanceId ||
    endpoint.searchParams.get('target') !== bridge.targetId ||
    [...endpoint.searchParams].length !== 2
  ) {
    throw new Error('Invalid native app bridge identity')
  }

  let projectRoot = process.cwd()
  let inline = false
  let pending = 0
  let blocked = false
  let windowAt = 0
  let batches = 0
  const inlinePath = '/__xplat_dev__/inline'
  const hubOrigin = endpoint.origin.replace(/^ws/, 'http')
  const logs = '/__xplat_dev__/logs'
  const stacks = '/__xplat_dev__/stacks'
  const relayPath = '/__xplat_dev__/app' + endpoint.search
  const relayPattern = '^' + relayPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'
  const relayProxy = {
    target: endpoint.origin.replace(/^ws/, 'http'),
    ws: true,
    rewriteWsOrigin: false,
    // Forward only this app channel; preserve Origin for Go validation.
    rewrite: () => endpoint.pathname + endpoint.search,
  }

  return {
    configResolved(config: ResolvedConfig) {
      projectRoot = config.root
      inline =
        browserShortcuts &&
        config.command === 'serve' &&
        process.env.XPLAT_DEVTOOLS_INLINE === 'managed-dev'
      if (deviceRelay) {
        // A project catch-all must not intercept the reserved app channel.
        const others = Object.entries(config.server.proxy ?? {}).filter(
          ([key]) => key !== relayPattern,
        )

        config.server.proxy = { [relayPattern]: relayProxy, ...Object.fromEntries(others) }
      }
    },
    resolveId(id: string) {
      if (browserShortcuts && id === SHORTCUTS_MODULE) {
        return '\0' + id
      }
    },
    async load(id) {
      if (!browserShortcuts || id !== '\0' + SHORTCUTS_MODULE) {
        return
      }
      // Resolve the runtime from the app so it shares the app's registry.
      const specifier = '@octane-xplat/platform/dev-actions'
      const runtime = await this.resolve(specifier, join(projectRoot, 'index.html'))
      let entry = runtime?.id
      if (!entry) {
        try {
          const require = createRequire(join(projectRoot, 'package.json'))
          const toolchain = createRequire(require.resolve('octane-xplat/package.json'))
          const devtools = createRequire(toolchain.resolve('@octane-xplat/devtools/package.json'))
          entry = devtools.resolve(specifier)
        } catch {
          return ''
        }
      }
      if (inline) {
        return `import { registerDevChannel } from ${JSON.stringify(entry)};
          const inline = (${createInlineDevtools.toString()})(${JSON.stringify(inlinePath)}, ${JSON.stringify(hubOrigin)}, ${JSON.stringify(bridge.token)});
          const dispose = (${installDevtoolsShortcuts.toString()})(registerDevChannel, inline.present);
          import.meta.hot?.dispose(() => { dispose?.(); inline.dispose(); });`
      }
      return `import { registerDevChannel } from ${JSON.stringify(entry)}; const dispose = (${installDevtoolsShortcuts.toString()})(registerDevChannel); if (dispose) import.meta.hot?.dispose(dispose);`
    },
    transformIndexHtml() {
      return [
        ...(browserShortcuts
          ? [{ tag: 'script', attrs: { type: 'module', src: SHORTCUTS_URL } }]
          : []),
        {
          tag: 'script',
          attrs: { type: 'module' },
          children: `${browserLogScript(bridge.token, logs)};(${installDevInspector.toString()})(${inspectDOM.toString()});`,
          injectTo: 'head-prepend',
        },
      ]
    },
    async configureServer(server: ViteDevServer) {
      // Devtools panels subscribe to this target's log stream over the
      // xplat-logs backend channel; absent under the plain-Vite fallback.
      const logsBackend = await loadDevBackend(server.config.root)
      const recent: DevLogRecord[] = []

      logsBackend?.subscribe((message) => {
        if (message.from === 'panel' && message.data?.type === 'subscribe') {
          logsBackend.sendToPanels({ type: 'snapshot', records: recent.slice() }, message.panel)
        }
      })

      server.httpServer?.once('close', () => logsBackend?.close())

      if (inline) {
        server.middlewares.use(async (req, res, next) => {
          if (req.url?.split('?')[0] !== inlinePath) {
            return next()
          }

          const { host, origin } = req.headers
          // A local proxy can terminate TLS before Vite. Preserve the browser's
          // origin and let the hub verify its exact scheme and authority against the grant.
          if (
            req.url !== inlinePath ||
            req.method !== 'POST' ||
            !host ||
            (origin !== `http://${host}` && origin !== `https://${host}`) ||
            req.headers['x-xplat-dev-token'] !== bridge.token
          ) {
            res.statusCode = 403
            res.end()
            return
          }

          try {
            const response = await fetch(hubOrigin + '/devtools/inline', {
              method: 'POST',
              headers: {
                origin,
                authorization: 'Bearer ' + bridge.token,
                'x-octane-dev-instance': bridge.instanceId,
                'x-xplat-dev-target': bridge.targetId,
              },
              redirect: 'error',
              signal: AbortSignal.timeout(305_000),
            })
            res.statusCode = response.status
            res.setHeader('cache-control', 'no-store')
            res.setHeader('content-type', 'application/json')
            res.end(response.ok ? await response.text() : undefined)
          } catch {
            res.statusCode = 502
            res.end()
          }
        })
      }

      server.middlewares.use(async (req, res, next) => {
        if (![logs, stacks].includes(req.url?.split('?')[0] ?? '')) {
          return next()
        }

        const reply = (status: number, value: unknown) => {
          res.statusCode = status
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify(value))
        }

        const origin = `${server.config.server.https ? 'https' : 'http'}://${req.headers.host}`

        if (
          req.method !== 'POST' ||
          (req.url !== logs && req.url !== stacks) ||
          req.headers['x-xplat-dev-token'] !== bridge.token ||
          (req.url === stacks && req.headers.origin !== undefined) ||
          (req.headers.origin !== undefined && req.headers.origin !== origin)
        ) {
          return reply(403, { error: 'Browser log request rejected' })
        }

        const now = Date.now()

        if (now - windowAt >= 1000) {
          windowAt = now
          batches = 0
        }

        if (pending >= 4 || batches >= 32 || blocked) {
          return reply(503, { error: 'Browser log sink busy' })
        }

        pending++
        batches++
        try {
          const body = await readBrowserLogRequest(req)

          if (req.url === stacks) {
            if (!isStackRequest(body, bridge)) {
              return reply(400, { error: 'Invalid source-stack request' })
            }

            const resolveStack = createDevStackResolver(() => server, { cachedOnly: true, origin })
            const sourceStacks: (string | null)[] = []

            for (const stack of body.stacks) {
              sourceStacks.push((await resolveStack(stack)) ?? null)
            }

            return reply(200, {
              version: 1,
              instanceId: bridge.instanceId,
              targetId: bridge.targetId,
              sourceStacks,
            })
          }

          const batch = formatBrowserLogBatch(body)

          if (blocked) {
            return reply(503, { error: 'Browser log sink busy' })
          }

          if (logsBackend && batch.accepted > 0) {
            const at = new Date().toISOString()
            const records = (body as { records: { level: string; line: string }[] }).records.map(
              (record) => ({ level: record.level, line: record.line, at }),
            )

            recent.push(...records)
            if (recent.length > DEV_LOG_RECENT_MAX) {
              recent.splice(0, recent.length - DEV_LOG_RECENT_MAX)
            }

            logsBackend.sendToPanels({ type: 'batch', records })
          }

          if (batch.text && !process.stderr.write(batch.text)) {
            blocked = true
            process.stderr.once('drain', () => {
              blocked = false
            })
          }

          reply(200, { accepted: batch.accepted })
        } catch {
          if (!res.destroyed) {
            reply(400, { error: 'Invalid browser log batch' })
          }
        } finally {
          pending--
        }
      })
    },
    name: 'xplat-native-app-debug',
    apply: (_config: unknown, environment: { command: string; mode: string }) =>
      environment.command === 'serve' || environment.mode === 'development',
    config() {
      const rate = process.env.XPLAT_DEV_MOTION_RATE

      return {
        ...(deviceRelay
          ? {
              server: {
                proxy: {
                  [relayPattern]: relayProxy,
                },
              },
            }
          : {}),
        define: {
          ...(rate === undefined
            ? {}
            : { __XPLAT_MOTION_DEV_RATE__: JSON.stringify(Number(rate)) }),
          __XPLAT_DEV_BRIDGE__: JSON.stringify({
            token: bridge.token,
            socket: deviceRelay ? relayPath : bridge.socket,
            instanceId: bridge.instanceId,
            targetId: bridge.targetId,
          }),
        },
      }
    },
  }
}

// Bound request bodies separately from the shared record contract. A slow
// or abandoned request must not retain an unbounded chunk list or pending slot.
function readBrowserLogRequest(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const cleanup = () => {
      clearTimeout(timer)
      req.off('data', data)
      req.off('end', end)
      req.off('error', fail)
      req.off('aborted', aborted)
      req.once('error', () => {})
    }

    const fail = (error: Error) => {
      cleanup()
      reject(error)
    }

    const aborted = () => fail(new Error('Browser log request aborted'))
    const data = (chunk: Buffer) => {
      size += chunk.length
      if (size > 128 * 1024) {
        fail(new Error('Browser log body exceeds bound'))
        req.destroy()
        return
      }

      chunks.push(chunk)
    }

    const end = () => {
      cleanup()
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('Invalid browser log JSON'))
      }
    }

    const timer = setTimeout(() => {
      fail(new Error('Browser log request timed out'))
      req.destroy()
    }, 2000)

    req.on('data', data).once('end', end).once('error', fail).once('aborted', aborted)
  })
}

// Only bounded raw strings cross this boundary, never executable module requests
// or caller-supplied maps. Cached Vite maps describe the current dev revision.
function isStackRequest(body, bridge): body is { stacks: string[] } {
  return (
    body?.version === 1 &&
    body.instanceId === bridge.instanceId &&
    body.targetId === bridge.targetId &&
    Array.isArray(body.stacks) &&
    body.stacks.length <= 20 &&
    body.stacks.every((stack) => typeof stack === 'string' && Buffer.byteLength(stack) <= 8192) &&
    Buffer.byteLength(JSON.stringify(body.stacks)) <= 24 * 1024
  )
}
