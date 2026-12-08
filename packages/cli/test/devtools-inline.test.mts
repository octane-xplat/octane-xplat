import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { test } from 'node:test'
import { nativeDevSocketPlugin } from '../dist/mcp/dev-socket.js'

async function listen(t, handler) {
  const server = createServer(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
  })
  return `127.0.0.1:${server.address().port}`
}

test('inline DevTools preserves the exact public HTTPS origin through an HTTP listener', async (t) => {
  const host = 'app.localhost'
  const allowedOrigin = `https://${host}`
  const token = 'b'.repeat(64)
  const instanceId = 'a'.repeat(32)
  const targetId = 'external'
  const hubOrigins = []
  const hub = await listen(t, (req, res) => {
    assert.equal(req.url, '/devtools/inline')
    assert.equal(req.method, 'POST')
    assert.equal(req.headers.authorization, `Bearer ${token}`)
    assert.equal(req.headers['x-octane-dev-instance'], instanceId)
    assert.equal(req.headers['x-xplat-dev-target'], targetId)
    const origin = req.headers.origin
    hubOrigins.push(origin)
    res.statusCode = origin === allowedOrigin ? 200 : 403
    res.end()
  })

  const bridge = {
    protocol: 'octane-app-debug',
    version: 1,
    instanceId,
    targetId,
    token,
    socket: `ws://${hub}/app?instance=${instanceId}&target=${targetId}`,
  }
  const previousBridge = process.env.XPLAT_DEV_APP_BRIDGE
  const previousMode = process.env.XPLAT_DEVTOOLS_INLINE
  process.env.XPLAT_DEV_APP_BRIDGE = JSON.stringify(bridge)
  process.env.XPLAT_DEVTOOLS_INLINE = 'managed-dev'
  let plugin
  try {
    plugin = nativeDevSocketPlugin({ browserShortcuts: true })
    plugin.configResolved({ command: 'serve', root: process.cwd() })
  } finally {
    for (const [key, previous] of Object.entries({
      XPLAT_DEV_APP_BRIDGE: previousBridge,
      XPLAT_DEVTOOLS_INLINE: previousMode,
    })) {
      if (previous === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = previous
      }
    }
  }

  const middlewares = []
  await plugin.configureServer({
    config: { root: process.cwd(), server: {} },
    middlewares: { use: (handler) => middlewares.push(handler) },
  })
  const vite = await listen(t, (req, res) => {
    middlewares[0](req, res, () => assert.fail('Inline request escaped the middleware'))
  })
  const call = (headers) =>
    new Promise((resolve, reject) => {
      const req = request(
        `http://${vite}/__xplat_dev__/inline`,
        { method: 'POST', headers: { host, 'x-xplat-dev-token': token, ...headers } },
        (res) => {
          res.resume()
          res.on('end', () => resolve(res.statusCode))
          res.on('error', reject)
        },
      )
      req.on('error', reject)
      req.end()
    })

  assert.equal(await call({ origin: allowedOrigin }), 200)
  assert.equal(await call({ origin: `http://${host}`, 'x-forwarded-proto': 'https' }), 403)
  assert.equal(
    await call({ origin: 'https://other.localhost', 'x-forwarded-host': 'other.localhost' }),
    403,
  )
  assert.equal(await call({ origin: allowedOrigin, 'x-xplat-dev-token': 'wrong' }), 403)
  assert.equal(await call({ 'x-forwarded-proto': 'https' }), 403)
  assert.deepEqual(hubOrigins, [allowedOrigin, `http://${host}`])
})
