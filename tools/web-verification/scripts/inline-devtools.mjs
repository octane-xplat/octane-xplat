import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import { scratchRun } from '../../cli-go/scratch.mjs'

const root = resolve(import.meta.dirname, '../../..')
const scratch = scratchRun(root, 'inline-devtools')
const project = join(scratch, 'app')
const children = []
let browser
let desktop
let host

function put(file, contents) {
  const path = join(project, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, contents)
}

function link(pkg, path) {
  const dest = join(project, 'node_modules', pkg)
  mkdirSync(dirname(dest), { recursive: true })
  symlinkSync(join(root, path), dest, 'junction')
}

async function port() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  await once(server, 'close')
  return port
}

function start(command, args, env) {
  const child = spawn(command, args, { cwd: project, env: { ...process.env, ...env } })
  children.push(child)
  child.stderr.pipe(process.stderr, { end: false })
  child.stdout.pipe(process.stdout, { end: false })
  return child
}

async function ready(child, check) {
  for (let n = 0; n < 300; n++) {
    assert.equal(child.exitCode, null, 'development child exited early')
    if (await check()) {
      return
    }
    await delay(100)
  }
  assert.fail('development child did not become ready')
}

try {
  link('@octane-xplat/cli', 'packages/cli')
  link('@octane-xplat/devtools', 'packages/devtools')
  link('@octane-xplat/jsx', 'packages/jsx')
  link('octane', 'packages/devtools/node_modules/octane')
  link('@octane-xplat/platform', 'packages/platform')
  link('octane-xplat', 'packages/toolchain')
  link('vite', 'node_modules/vite')
  put(
    'package.json',
    JSON.stringify({
      name: 'inline-devtools-check',
      xplat: { targets: { web: {} } },
      type: 'module',
      dependencies: { 'managed-dev-probe': '0.0.0' },
    }),
  )
  put(
    'node_modules/managed-dev-probe/package.json',
    JSON.stringify({
      name: 'managed-dev-probe',
      type: 'module',
      exports: { './devtools': './panel.tsrx' },
      octaneXplat: { devtoolsPanel: './devtools' },
    }),
  )
  put(
    'node_modules/managed-dev-probe/panel.tsrx',
    `
/** @jsxImportSource @octane-xplat/jsx/dom */
import { useEffect, useState } from 'octane'
function Panel({ connection, state }) {
  const [message, setMessage] = useState('Waiting for backend')
  useEffect(() => {
    if (state !== 'live') return
    const stop = connection.subscribe((frame) => {
      if (frame.from === 'backend' && frame.channel === 'managed-dev-probe') setMessage(frame.data)
    })
    const request = (backends) => {
      const backend = backends.find((item) => item.channel === 'managed-dev-probe')
      if (backend) connection.sendToBackend(backend.channel, backend.targetId, 'ping')
    }
    request(connection.backends())
    const stopBackends = connection.onBackends(request)
    return () => { stop(); stopBackends() }
  }, [state, connection])
  return <div>{message}</div>
}
export default { id: 'managed-dev', title: 'Managed Dev', Panel }
`,
  )
  put(
    'backend.mjs',
    `
import { connectDevBackend } from '@octane-xplat/devtools/backend'
const backend = connectDevBackend('managed-dev-probe')
backend.subscribe((message) => {
  if (message.from === 'panel' && message.data === 'ping') {
    backend.sendToPanels('Live response from the project backend', message.panel)
  }
})
setInterval(() => {}, 1000)
`,
  )
  put(
    'vite.config.mjs',
    `
import { defineConfig } from 'octane-xplat/vite'
export default defineConfig({
  server: { fs: { allow: [process.cwd(), ${JSON.stringify(root)}] } },
})
`,
  )
  put('index.html', '<!doctype html><button>App focus</button>')
  const inlinePort = await port()
  const ordinaryPort = await port()
  const inlineOrigin = `http://127.0.0.1:${inlinePort}`
  const ordinaryOrigin = `http://127.0.0.1:${ordinaryPort}`
  const grantFile = join(project, 'grant.json')
  // Node's default child stdin is a socket on Unix. Give the host a real pipe.
  host = start(
    'sh',
    [
      '-c',
      'cat | "$@"',
      'devtools-host',
      join(root, 'packages/cli/bin/xplat.exe'),
      'devtools',
      '--project',
      project,
      '--host-backend',
      'backend.mjs',
    ],
    {
      XPLAT_DEV_CACHE: join(scratch, 'cache'),
      XPLAT_EXTERNAL_DEV_GRANT_FILE: grantFile,
      XPLAT_EXTERNAL_DEV_APP_ORIGINS: JSON.stringify([inlineOrigin, ordinaryOrigin]),
    },
  )
  let grant
  await ready(host, () => {
    try {
      grant = JSON.parse(readFileSync(grantFile, 'utf8'))
      return true
    } catch {
      return false
    }
  })

  const endpoint = new URL(grant.socket)
  const hub = endpoint.origin.replace('ws:', 'http:')
  // Register a native-protocol listener so shortcuts can be observed without
  // opening an actual macOS window.
  const { servers } = await (await fetch(hub + '/devtools/servers')).json()
  const record = servers.find((server) => server.instanceId === grant.instanceId)
  const shortcuts = []
  desktop = new WebSocket(endpoint.origin + '/devtools')
  await once(desktop, 'open')
  desktop.send(
    JSON.stringify({
      protocol: 'octane-devtools',
      version: 1,
      instanceId: grant.instanceId,
      token: record.devtoolsToken,
      desktopTabs: ['managed-dev', 'actions', 'elements'],
    }),
  )
  const desktopReady = once(desktop, 'message')
  desktop.addEventListener('message', ({ data }) => {
    const frame = JSON.parse(data)
    if (frame.channel === 'xplat-devtools-shortcut') {
      shortcuts.push(frame.data.tab)
    }
  })
  assert.equal(JSON.parse((await desktopReady)[0].data).type, 'ready')

  const appEnv = { XPLAT_DEV_APP_BRIDGE: JSON.stringify(grant) }
  async function startVite(port, mode) {
    const env = { ...appEnv, XPLAT_DEVTOOLS_INLINE: mode }
    const vite = start(
      process.execPath,
      [
        'node_modules/vite/bin/vite.js',
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--strictPort',
      ],
      env,
    )
    await ready(vite, async () => (await fetch(`http://127.0.0.1:${port}`).catch(() => null))?.ok)
    return vite
  }

  async function stopVite(vite) {
    const closed = once(vite, 'close')
    vite.kill()
    await closed
  }

  const inlineVite = await startVite(inlinePort, 'managed-dev')

  const issueHeaders = {
    origin: inlineOrigin,
    authorization: 'Bearer ' + grant.token,
    'x-octane-dev-instance': grant.instanceId,
    'x-xplat-dev-target': grant.targetId,
  }
  for (const invalid of [
    { origin: 'http://127.0.0.1:1' },
    { authorization: 'Bearer ' + record.devtoolsToken },
    { 'x-xplat-dev-target': 'wrong-target' },
  ]) {
    const denied = await fetch(hub + '/devtools/inline', {
      method: 'POST',
      headers: { ...issueHeaders, ...invalid },
    })
    assert.equal(denied.status, 403)
  }
  assert.equal(
    (
      await fetch(inlineOrigin + '/__xplat_dev__/inline', {
        method: 'POST',
        headers: { origin: inlineOrigin },
      })
    ).status,
    403,
  )

  browser = await chromium.launch()
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const load = async (origin) => {
    const registered = page
      .waitForEvent('websocket', (ws) => ws.url() === grant.socket)
      .then((socket) =>
        socket.waitForEvent(
          'framereceived',
          ({ payload }) => JSON.parse(payload).type === 'registered',
        ),
      )
    await Promise.all([registered, page.goto(origin)])
  }
  await load(inlineOrigin)
  const appButton = page.getByRole('button', { name: 'App focus' })
  await appButton.focus()
  await page.keyboard.press('Alt+Shift+k')
  const frame = page.frameLocator('iframe[title="Xplat DevTools"]')
  await frame.getByText('Live response from the project backend').waitFor({ timeout: 60_000 })
  const frameUrl = await page.locator('iframe').getAttribute('src')
  assert.equal(new URL(frameUrl).origin, hub)
  assert.equal(new URL(page.url()).origin, inlineOrigin)
  assert.deepEqual(shortcuts, [])
  assert.equal(
    (await fetch(frameUrl)).headers.get('content-security-policy'),
    'frame-ancestors ' + inlineOrigin,
  )
  const panelRecord = await fetch(frameUrl + 'record')
  assert.equal(panelRecord.headers.get('access-control-allow-origin'), null)
  const scopedRecord = await panelRecord.json()
  assert.equal(scopedRecord.instanceId, grant.instanceId)
  assert.deepEqual(Object.keys(scopedRecord).sort(), [
    'appRoot',
    'devtoolsToken',
    'endpoint',
    'instanceId',
    'key',
  ])
  const unscopedUrl = frameUrl.replace('/devtools/inline/', '/devtools/project/')
  assert.equal((await fetch(unscopedUrl)).status, 404)

  await frame.getByRole('button', { name: 'Move panel to left edge' }).click()
  assert.equal(await page.locator('iframe').evaluate((node) => node.style.left), '16px')
  await frame.getByRole('button', { name: 'Close panel' }).click()
  await page.locator('iframe').waitFor({ state: 'detached' })
  assert.equal(await appButton.evaluate((node) => document.activeElement === node), true)

  await page.keyboard.press('Alt+Shift+l')
  await ready(host, () => shortcuts.length === 1)
  await page.keyboard.press('Alt+Shift+i')
  await appButton.click()
  await ready(host, () => shortcuts.length === 2)
  assert.deepEqual(shortcuts, ['actions', 'elements'])

  await stopVite(inlineVite)
  const ordinaryVite = await startVite(ordinaryPort)
  await load(ordinaryOrigin)
  await page.keyboard.press('Alt+Shift+k')
  await ready(host, () => shortcuts.length === 3)
  assert.deepEqual(shortcuts, ['actions', 'elements', 'managed-dev'])
  assert.equal(await page.locator('iframe').count(), 0)

  await stopVite(ordinaryVite)
  const build = start(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], {
    ...appEnv,
    XPLAT_DEVTOOLS_INLINE: 'managed-dev',
  })
  assert.equal((await once(build, 'close'))[0], 0, 'production app build failed')
  const dist = join(project, 'dist')
  for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) {
      continue
    }
    const content = readFileSync(join(file.parentPath, file.name), 'utf8')
    assert.ok(!content.includes('xplat-devtools-shortcuts'))
    assert.ok(!content.includes('/__xplat_dev__/inline'))
    assert.ok(!content.includes(grant.token))
  }
  assert.deepEqual(errors, [])
  console.log(
    'Inline Managed Dev, live backend exchange, scoped grants, ordinary shortcuts, and production exclusion passed.',
  )
} finally {
  await browser?.close()
  desktop?.close()
  for (const child of children.reverse()) {
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'close')
      child.stdin.end()
      if (child !== host) {
        child.kill()
      }
      await closed
    }
  }
  rmSync(scratch, { recursive: true, force: true })
}
