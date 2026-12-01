// DOM style, geometry and browser hit-testing only; no image capture.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tsrx } from '@octane-xplat/cli/vite'
import { chromium, firefox, webkit } from 'playwright'
import { build, preview } from 'vite'
import { octane } from 'octane/compiler/vite'

const outDir = mkdtempSync(join(tmpdir(), 'smooth-corners-web-'))
const config = {
  configFile: false,
  root: process.env.XPLAT_SMOOTH_FIXTURE ?? fileURLToPath(new URL('./fixture', import.meta.url)),
  plugins: [tsrx('web'), octane({ ssr: false })],
  resolve: {
    conditions: ['web'],
    dedupe: ['octane'],
    extensions: ['.web.tsrx', '.tsrx', '.web.ts', '.ts', '.mjs', '.js', '.json'],
  },
  build: { outDir, emptyOutDir: true },
  preview: { host: '127.0.0.1', port: 0 },
}

let browser
let server

try {
  await build(config)
  server = await preview(config)

  const engine = { chromium, firefox, webkit }[process.env.XPLAT_WEB_BROWSER ?? 'chromium']

  if (!engine) {
    throw new Error('Unsupported XPLAT_WEB_BROWSER')
  }

  browser = await engine.launch({ headless: true })

  const page = await browser.newPage()

  page.setDefaultTimeout(15000)

  const errors = []

  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.error(error.message)
  })

  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() =>
    document.querySelector('#panel [aria-hidden] div')?.style.clipPath.startsWith('path('),
  )
  await page.waitForFunction(() =>
    document.getElementById('pill')?.style.getPropertyValue('--vx-corner-host-path').startsWith('path('),
  )
  assert.equal(await page.locator('#pill').evaluate(node => node.tagName), 'BUTTON')

  const layoutHost = await page.locator('#layout-panel').elementHandle()
  const layoutFrames = () => page.evaluate(() => {
    const first = document.getElementById('layout-first').getBoundingClientRect()
    const second = document.getElementById('layout-second').getBoundingClientRect()
    return { width: first.width, height: first.height, dx: second.x - first.x, dy: second.y - first.y }
  })
  for (const mode of ['block', 'flex', 'block', 'grid', 'block']) {
    await page.locator(`#layout-${mode}`).click()
    await page.waitForFunction((mode) =>
      getComputedStyle(document.getElementById('layout-panel')).display === mode, mode)
    const frames = await layoutFrames()
    assert.equal(frames.height, 20)
    assert.equal(frames.width, mode === 'block' ? 240 : 116)
    assert.equal(frames.dx, mode === 'block' ? 0 : 124)
    assert.equal(frames.dy, mode === 'block' ? 20 : 0)
    assert.equal(await layoutHost.evaluate(node => node === document.getElementById('layout-panel')), true)
  }

  const read = () =>
    page.evaluate(() => {
      const panel = document.getElementById('panel')
      const paint = panel.querySelector('[aria-hidden] div')
      const bounds = panel.getBoundingClientRect()
      const badge = document.getElementById('badge').getBoundingClientRect()

      return {
        overflow: getComputedStyle(panel).overflow,
        clip: getComputedStyle(panel).clipPath,
        background: getComputedStyle(panel).backgroundColor,
        surfaceBackground: getComputedStyle(paint).backgroundColor,
        surfaceClip: getComputedStyle(paint).clipPath,
        surfaceRadius: getComputedStyle(paint).borderRadius,
        surfaceBorder: getComputedStyle(paint).borderTopWidth,
        width: bounds.width,
        shadowWidth: panel.parentElement.querySelector('svg > path').getBBox().width,
        shadowTransform: panel.parentElement.querySelector('svg > path').getAttribute('transform'),
        badgeReachable: document.elementFromPoint(badge.right - 5, badge.top + 10)?.id === 'badge',
        shadowOutsideClip: panel.parentElement.querySelector('svg > defs > filter') !== null,
      }
    })

  const geometry = await page.evaluate(() => {
    const percent = document.getElementById('percent')
    const classOnly = document.getElementById('class-only')
    const transformed = document.getElementById('transformed')

    return {
      percent: percent.offsetWidth,
      percentOuter: percent.parentElement.offsetWidth,
      classOnly: classOnly.offsetWidth,
      classOuter: classOnly.parentElement.offsetWidth,
      transformed: transformed.getBoundingClientRect().width,
      contentOpacity: getComputedStyle(transformed).opacity,
      outerOpacity: getComputedStyle(transformed.parentElement).opacity,
    }
  })

  assert.equal(geometry.percent, 200)
  assert.equal(geometry.percentOuter, 200)
  assert.equal(geometry.classOnly, 200)
  assert.equal(geometry.classOuter, 200)
  assert.ok(Math.abs(geometry.transformed - 240) < 0.1)
  assert.equal(geometry.contentOpacity, '1')
  assert.equal(geometry.outerOpacity, '0.5')

  const initial = await read()

  assert.equal(initial.overflow, 'visible')
  assert.equal(initial.clip, 'none')
  assert.equal(initial.background, 'rgba(0, 0, 0, 0)')
  assert.equal(initial.surfaceBackground, 'rgb(219, 234, 254)')
  assert.ok(initial.surfaceClip.startsWith('path('))
  assert.equal(initial.surfaceRadius, '0px')
  assert.equal(initial.surfaceBorder, '0px')
  assert.equal(initial.badgeReachable, true)
  assert.equal(initial.shadowOutsideClip, true)
  assert.ok(Math.abs(initial.shadowWidth - (initial.width + 4)) < 0.01)
  assert.equal(initial.shadowTransform, 'translate(-2 -2)')
  await page.locator('#badge').click({ position: { x: 65, y: 10 } })
  assert.equal(await page.locator('#clicks').textContent(), '1')

  await page.locator('#hide').click()
  await page.waitForFunction(() =>
    document.getElementById('panel').style.clipPath.startsWith('path('),
  )

  const hidden = await read()

  assert.equal(hidden.badgeReachable, false)
  assert.equal(hidden.clip, hidden.surfaceClip)
  assert.equal(hidden.width, initial.width)
  assert.equal(hidden.shadowOutsideClip, true)

  await page.locator('#resize').click()
  await page.waitForFunction(() => document.getElementById('panel').offsetWidth === 260)
  await page.waitForFunction(() => document.getElementById('panel').style.clipPath.includes('260'))

  const resized = await read()

  assert.notEqual(resized.surfaceClip, initial.surfaceClip)
  assert.equal(resized.clip, resized.surfaceClip)

  await page.locator('#show').click()
  await page.waitForFunction(
    () => getComputedStyle(document.getElementById('panel')).clipPath === 'none',
  )

  await page.locator('#reset').click()
  await page.locator('#class-clip').click()
  await page.waitForFunction(() =>
    document.getElementById('panel').style.clipPath.startsWith('path('),
  )

  await page.locator('#class-clip').click()
  await page.waitForFunction(
    () => getComputedStyle(document.getElementById('panel')).clipPath === 'none',
  )

  // Bamboo emits layered utilities — a framework overflow default must not
  // outrank an authored layered class in the browser cascade (issue #204).
  await page.locator('#class-clip-layered').click()
  await page.waitForFunction(
    () =>
      getComputedStyle(document.getElementById('panel')).overflow === 'hidden' &&
      document.getElementById('panel').style.clipPath.startsWith('path('),
  )

  await page.locator('#class-clip-layered').click()
  await page.waitForFunction(
    () => getComputedStyle(document.getElementById('panel')).clipPath === 'none',
  )

  // The standalone frame already owns separate paint and content. Keep the
  // real focus target and mount a single sibling ring only while it is active.
  const pill = page.locator('#focus-pill')
  const pillHost = await pill.elementHandle()
  const focusFrame = page.locator('#focus-panel').locator('..')
  const ring = focusFrame.locator('.vx-smooth-focus-ring')
  const mask = ring.locator('mask').first()
  const outerStroke = ring.locator('.vx-smooth-focus-ring__outer-stroke')
  const innerStroke = ring.locator('.vx-smooth-focus-ring__inner-stroke')
  assert.equal(await ring.count(), 0)
  await page.locator('#before-focus-pill').focus()
  await page.keyboard.press(engine === webkit ? 'Alt+Tab' : 'Tab')
  await ring.waitFor({ state: 'visible' })
  await page.waitForFunction(() =>
    document.querySelector('.vx-smooth-focus-ring mask')?.getAttribute('x') === '-5',
  )
  assert.equal(await pill.evaluate((node) => node.matches(':focus-visible')), true)
  assert.equal(await pillHost.evaluate((node) => document.activeElement === node), true)
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('#focus-pill-presses').textContent(), '1')
  assert.equal(await outerStroke.evaluate((node) => getComputedStyle(node).stroke), 'rgb(34, 76, 170)')
  assert.equal(await outerStroke.evaluate((node) => getComputedStyle(node).strokeWidth), '10px')
  assert.equal(await innerStroke.evaluate((node) => getComputedStyle(node).strokeWidth), '0px')
  assert.deepEqual(await ring.evaluate((svg) => {
    const content = document.getElementById('focus-panel')
    const border = svg.querySelector('.vx-smooth-focus-ring__outer-stroke').getAttribute('d')
    const box = content.getBoundingClientRect()
    const expected = document.createElement('div').style
    expected.clipPath = 'path("' + border + '")'
    return {
      outsideClip: svg.parentElement === content.parentElement,
      samePath: content.style.clipPath === expected.clipPath,
      pointerEvents: getComputedStyle(svg).pointerEvents,
      receivesInput: Boolean(
        document.elementFromPoint(box.x + box.width / 2, box.y - 4)?.closest('.vx-smooth-focus-ring'),
      ),
    }
  }), { outsideClip: true, samePath: true, pointerEvents: 'none', receivesInput: false })

  await focusFrame.evaluate((element) => {
    element.style.setProperty('--focus-outline-width', '4px')
    element.style.setProperty('--focus-outline-offset', '44px')
    element.style.setProperty('--focus-outline-color', 'tomato')
  })
  await page.waitForFunction(() =>
    document.querySelector('.vx-smooth-focus-ring mask')?.getAttribute('x') === '-48',
  )
  assert.equal(await mask.getAttribute('width'), '246')
  assert.equal(await outerStroke.evaluate((node) => getComputedStyle(node).stroke), 'rgb(255, 99, 71)')
  assert.equal(await outerStroke.evaluate((node) => getComputedStyle(node).strokeWidth), '96px')

  await focusFrame.evaluate((element) => {
    element.style.setProperty('--focus-outline-offset', '-6px')
    element.style.width = '190px'
  })
  await page.waitForFunction(() =>
    document.querySelector('.vx-smooth-focus-ring')?.getAttribute('viewBox') === '0 0 190 40',
  )
  assert.equal(await outerStroke.evaluate((node) => getComputedStyle(node).strokeWidth), '0px')
  assert.equal(await innerStroke.evaluate((node) => getComputedStyle(node).strokeWidth), '12px')
  assert.equal(await ring.locator('.vx-smooth-focus-ring__inner-cutout').evaluate(
    (node) => getComputedStyle(node).strokeWidth,
  ), '4px')
  assert.equal(await pillHost.evaluate((node) => document.activeElement === node), true)

  const scrollReads = await page.evaluate(async () => {
    const prototype = SVGGraphicsElement.prototype
    const original = prototype.getBBox
    let reads = 0
    prototype.getBBox = function (...options) {
      reads++
      return original.apply(this, options)
    }
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      reads = 0
      for (let frame = 0; frame < 5; frame++) {
        scrollBy(0, frame % 2 ? 4 : -4)
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      return reads
    } finally {
      prototype.getBBox = original
    }
  })
  assert.equal(scrollReads, 0)

  await page.locator('#after-focus-pill').click()
  await ring.waitFor({ state: 'detached' })
  await pill.click()
  await ring.waitFor({ state: 'hidden' })
  assert.equal(await pill.evaluate((node) => node.matches(':focus-visible')), false)

  await page.locator('#before-focus-pill').focus()
  await page.keyboard.press(engine === webkit ? 'Alt+Tab' : 'Tab')
  await ring.waitFor({ state: 'visible' })
  await page.keyboard.press('Delete')
  await pill.waitFor({ state: 'detached' })
  await ring.waitFor({ state: 'detached' })

  assert.deepEqual(errors, [])
  console.log(
    'SmoothCorners web: default visibility, child hit-testing, hidden clip, unlayered and layered class removal, resize, shadow separation, and shaped keyboard focus passed.',
  )
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
