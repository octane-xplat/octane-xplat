import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://127.0.0.1:5173/floating.html'
const browser = await chromium.launch()

try {
  const page = await browser.newPage()

  page.setDefaultTimeout(8000)

  const errors = []

  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.error(error.message)
  })

  await page.goto(url)

  const host = page.locator('[data-isolet="xplat-devtools-preview"]')

  await host.waitFor({ state: 'attached' })
  assert.equal(await host.isVisible(), false)
  await host.locator('.dt-tab').first().waitFor({ state: 'attached' })
  assert.equal(
    await page.locator('style[data-vite-dev-id]').count(),
    0,
    'DevTools styles stay out of the host document',
  )

  const card = page.getByRole('button', { name: 'Catalog card' })

  await card.focus()
  await page.keyboard.press('Alt+Shift+l')

  const close = host.getByRole('button', { name: 'Close panel', exact: true })
  const moveLeft = host.getByRole('button', { name: 'Move panel to left edge', exact: true })
  const moveRight = host.getByRole('button', { name: 'Move panel to right edge', exact: true })

  await close.waitFor()
  assert.equal(await close.locator('svg').count(), 1)
  assert.equal(await close.evaluate((node) => node.textContent.trim()), '')
  assert.deepEqual(
    await close.evaluate((node) => {
      const { width, height, backgroundColor, borderRadius } = getComputedStyle(node)

      return [width === height, backgroundColor, borderRadius]
    }),
    [true, 'rgba(0, 0, 0, 0)', '50%'],
  )

  await close.hover()
  assert.notEqual(
    await close.evaluate((node) => getComputedStyle(node).backgroundColor),
    'rgba(0, 0, 0, 0)',
  )

  await moveLeft.click()
  assert.equal(await host.evaluate((node) => node.getBoundingClientRect().left), 16)
  await moveRight.click()
  assert.equal(await host.evaluate((node) => innerWidth - node.getBoundingClientRect().right), 16)
  await moveLeft.click()
  await host.getByRole('button', { name: /Run Refresh catalog/ }).click()
  await host.getByRole('button', { name: /Run Refresh catalog.*, Succeeded/ }).waitFor()
  await host.getByRole('tab', { name: 'Tweaks', exact: true }).click()
  await host.getByRole('button', { name: 'Pick Accent color', exact: true }).click()

  const picker = host.locator('.panel-editor-popover')

  await picker.waitFor()
  assert.equal(
    await picker.evaluate(
      (node) => node.getRootNode() === document.querySelector('[data-isolet]').shadowRoot,
    ),
    true,
  )

  assert.equal(await page.evaluate(() => !!document.querySelector('.panel-editor-popover')), false)
  await page.keyboard.press('Escape')
  await picker.waitFor({ state: 'hidden' })
  await close.click()
  assert.equal(await card.evaluate((node) => node === document.activeElement), true)
  await card.click({ modifiers: ['Alt', 'Shift'] })
  await host.getByRole('textbox', { name: 'Filter properties' }).waitFor()
  assert.equal(await host.evaluate((node) => node.getBoundingClientRect().left), 16)
  assert.deepEqual(errors, [])
  console.log(
    'Floating shortcuts, header controls, side switching, action invocation, shadow-root color picker, focus restoration, and element inspection passed.',
  )
} finally {
  await browser.close()
}
