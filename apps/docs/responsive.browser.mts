// Local browser coverage; excluded from the lightweight PR gate.
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'
import { preview } from 'vite'
import { fileURLToPath } from 'node:url'

// Transformed rectangles can report a fractional rounding error.
const minimumTouchTarget = 44 - 0.01

const server = await preview({
  root: fileURLToPath(new URL('.', import.meta.url)),
  preview: { host: '127.0.0.1', port: 0, strictPort: true },
})

try {
  const address = server.httpServer.address()

  assert(address && typeof address === 'object')

  const base = `http://127.0.0.1:${address.port}`

  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch()

    try {
      const page = await browser.newPage({ reducedMotion: 'reduce' })
      const errors = []

      page.on('pageerror', (error) => errors.push(error.message))

      const coveredText = new Set()

      for (const width of [320, 390, 720, 768, 1024, 1100, 1101, 1440]) {
        await page.setViewportSize({ width, height: 812 })
        for (const path of ['/', '/navigation', '/goal-counter', '/styling']) {
          await page.goto(`${base}${path}`)
          await page.locator('.doc .h1').waitFor()
          await page.evaluate(() => document.fonts.ready)

          // Body width alone misses an oversized article clipped by its scrollport.
          const sizes = await page.evaluate(() =>
            ['.content', '.doc-page', '.doc'].map((selector) => {
              const node = document.querySelector(selector)

              return { selector, available: node.clientWidth, actual: node.scrollWidth }
            }),
          )

          for (const size of sizes) {
            assert.ok(
              size.actual <= size.available + 1,
              `${engine.name()} ${path} at ${width}px: ${size.selector} overflows`,
            )
          }

          if (path !== '/') {
            const actions = await page.locator('.doc-copy-toggle').evaluate((toggle) => {
              const article = toggle.closest('.doc')!
              const pageRight = toggle.closest('.doc-page')!.getBoundingClientRect().right
              const inset = parseFloat(getComputedStyle(article).paddingRight)

              return {
                expectedRight: pageRight - inset,
                toggleRight: toggle.getBoundingClientRect().right,
              }
            })

            assert.ok(
              Math.abs(actions.toggleRight - actions.expectedRight) <= 1,
              `${engine.name()} ${path} at ${width}px: page actions don't align with the article's right inset`,
            )
          }

          if (path === '/styling' && (width === 320 || width === 1101)) {
            const viewport = page.getByRole('region', { name: 'Scrollable table' }).first()
            const bounds = await viewport.evaluate((node) => {
              const table = node.querySelector('table')!
              const docPage = node.closest('.doc-page')!
              const pageBounds = docPage.getBoundingClientRect()
              const viewportBounds = node.getBoundingClientRect()
              const extraClips = []

              for (
                let ancestor = table.parentElement;
                ancestor && ancestor !== docPage;
                ancestor = ancestor.parentElement
              ) {
                if (ancestor !== node && getComputedStyle(ancestor).overflowX !== 'visible') {
                  extraClips.push(ancestor.className)
                }
              }

              return {
                leftOffset: viewportBounds.left - pageBounds.left,
                rightOffset: viewportBounds.right - pageBounds.right,
                scrollRange: node.scrollWidth - node.clientWidth,
                extraClips,
              }
            })
            const label = `${engine.name()} ${path} at ${width}px`

            assert.ok(
              Math.abs(bounds.leftOffset) <= 1 && Math.abs(bounds.rightOffset) <= 1,
              `${label}: table scrollport doesn't meet the page edges`,
            )
            assert.deepEqual(bounds.extraClips, [], `${label}: an inner wrapper clips the table`)
            assert.ok(bounds.scrollRange > 0, `${label}: the table has no horizontal scroll range`)

            await viewport.hover()
            await page.mouse.wheel(80, 0)
            await page.waitForFunction((node) => node.scrollLeft > 0, await viewport.elementHandle())
            const lastColumnOffset = await viewport.evaluate((node) => {
              node.scrollLeft = node.scrollWidth

              return (
                node.querySelector('table')!.getBoundingClientRect().right -
                node.closest('.doc-page')!.getBoundingClientRect().right
              )
            })

            assert.ok(Math.abs(lastColumnOffset) <= 1, `${label}: scrolling cannot reach the last column`)
          }

          const handheld = width <= 1100

          assert.equal(await page.locator('.mobile-header').isVisible(), handheld)
          assert.equal(await page.locator('.side').isVisible(), !handheld)
          if (!handheld) {
            continue
          }

          // An article can fit while its text and controls remain too small.
          const text = await page.evaluate(() => {
            const minimums = {
              '.p': 18,
              '.li-text': 18,
              '.quote .lede-content': 18,
              '.callout-line': 18,
              '.agent-prompt-copy': 18,
              '.code span': 16,
              '.td': 16,
              '.h1': 32,
              '.h2': 26,
            }

            return Object.entries(minimums).flatMap(([selector, minimum]) =>
              Array.from(document.querySelectorAll(selector), (node) => {
                const style = getComputedStyle(node)

                return {
                  selector,
                  minimum,
                  size: parseFloat(style.fontSize),
                  weight: Number(style.fontWeight),
                }
              }),
            )
          })

          for (const run of text) {
            coveredText.add(run.selector)

            const label = `${engine.name()} ${path} at ${width}px: ${run.selector}`

            assert.ok(run.size >= run.minimum, `${label} is only ${run.size}px`)
            assert.ok(run.weight >= 400, `${label} uses thin weight ${run.weight}`)
          }

          const targets = await page.evaluate(() =>
            Array.from(
              document.querySelectorAll(
                '.mobile-header [role="button"], .doc-copy, .doc-copy-toggle, .home-action, .agent-prompt-icon-button, .agent-prompt-expand',
              ),
              (node) => {
                const rect = node.getBoundingClientRect()

                return {
                  label: node.getAttribute('aria-label') ?? node.textContent.trim(),
                  width: rect.width,
                  height: rect.height,
                }
              },
            ).filter((target) => target.width > 0 && target.height > 0),
          )

          for (const target of targets) {
            assert.ok(
              target.width >= minimumTouchTarget && target.height >= minimumTouchTarget,
              `${engine.name()} ${path} at ${width}px: ${target.label} is only ${target.width}×${target.height}`,
            )
          }
        }
      }

      // Guides currently contain no callouts; their scale is checked when present.
      for (const selector of [
        '.p',
        '.li-text',
        '.quote .lede-content',
        '.agent-prompt-copy',
        '.code span',
        '.td',
        '.h1',
        '.h2',
      ]) {
        assert.ok(coveredText.has(selector), `Missing reading-scale coverage for ${selector}`)
      }

      // Chromium resolves tab-size in the block's font; .code itself must carry
      // the mono face or a tab collapses to ~7px instead of two glyph widths.
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 812 })
        await page.goto(`${base}/component-workshop`)
        await page.locator('.doc .h1').waitFor()
        await page.evaluate(() => document.fonts.ready)

        const step = await page.evaluate(() => {
          for (const code of document.querySelectorAll('.code')) {
            const nodes = []
            const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT)
            let node

            while ((node = walker.nextNode())) {
              nodes.push(node)
            }

            const starts = new Map()
            let offset = 0

            for (const line of nodes
              .map((n) => n.data)
              .join('')
              .split('\n')) {
              const tabs = line.match(/^\t+/)?.[0].length
              const glyph = /\S/.exec(line)?.index

              if (tabs && glyph != null && !starts.has(tabs)) {
                let rest = offset + glyph
                let target

                for (const n of nodes) {
                  if (rest < n.data.length) {
                    target = [n, rest]
                    break
                  }

                  rest -= n.data.length
                }

                if (target) {
                  const range = document.createRange()

                  range.setStart(target[0], target[1])
                  range.setEnd(target[0], target[1] + 1)
                  starts.set(tabs, range.getBoundingClientRect().left)
                }
              }

              offset += line.length + 1
            }

            if (starts.has(1) && starts.has(2)) {
              const probe = document.createElement('span')

              probe.textContent = '0000000000'
              code.querySelector('span').append(probe)

              const ch = probe.getBoundingClientRect().width / 10

              probe.remove()
              return { step: starts.get(2) - starts.get(1), expected: 2 * ch }
            }
          }
        })

        assert.ok(step, `${engine.name()} at ${width}px: no tab-indented .code lines`)
        assert.ok(
          Math.abs(step.step - step.expected) <= 1.5,
          `${engine.name()} at ${width}px: code tab step is ${step.step.toFixed(1)}px, expected ~${step.expected.toFixed(1)}px`,
        )
      }

      // Web .vx-view computes display: block, so a .li authored as a flex row
      // collapses to inline text — marker and text run together with no gap.
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 812 })
        await page.goto(`${base}/toolchain`)
        await page.locator('.doc .h1').waitFor()
        await page.evaluate(() => document.fonts.ready)

        const items = await page.evaluate(() =>
          Array.from(document.querySelectorAll('.li'), (li) => {
            const marker = li.querySelector('.li-marker').getBoundingClientRect()
            const text = li.querySelector('.li-text')
            const rect = text.getBoundingClientRect()
            const line = parseFloat(getComputedStyle(text).lineHeight)

            return {
              gap: rect.left - marker.right,
              row: Math.abs(rect.top - marker.top),
              lines: rect.height / line,
            }
          }),
        )

        assert.ok(items.length > 0, `${engine.name()} /toolchain at ${width}px: no .li items`)
        for (const item of items) {
          assert.ok(
            item.gap >= 8 && item.row <= 2,
            `${engine.name()} /toolchain at ${width}px: list marker and text overlap/stack`,
          )
        }

        if (width === 390) {
          assert.ok(
            items.some((item) => item.lines > 1.5),
            `${engine.name()} /toolchain at ${width}px: no wrapped .li-text`,
          )
        }
      }

      for (const width of [320, 390, 768, 1024, 1100]) {
        await page.setViewportSize({ width, height: 812 })
        await page.goto(base)
        await page.getByRole('button', { name: 'Open menu', exact: true }).click()

        const menu = page.getByRole('dialog', { name: 'Documentation menu' })

        await menu.waitFor()
        await menu.getByText('Move between screens', { exact: true }).waitFor()

        const navTargets = await menu
          .locator('.nav-row, .side-item, .mode-toggle')
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const rect = node.getBoundingClientRect()

              return {
                label: node.getAttribute('aria-label') ?? node.textContent.trim(),
                width: rect.width,
                height: rect.height,
              }
            }),
          )

        assert.ok(
          navTargets.length > 0 &&
            navTargets.every(
              (rect) => rect.width >= minimumTouchTarget && rect.height >= minimumTouchTarget,
            ),
          `${engine.name()} at ${width}px: undersized menu targets ${JSON.stringify(navTargets.filter((rect) => rect.width < minimumTouchTarget || rect.height < minimumTouchTarget))}`,
        )

        // Pointer activation also checks that the sheet is inside the viewport.
        await menu.getByText('Move between screens', { exact: true }).click()
        await page.waitForURL('**/navigation')
        await menu.waitFor({ state: 'detached' })
        await page.getByRole('button', { name: 'More page actions', exact: true }).click()

        const actionBounds = await page.getByRole('menu').evaluate((node) => {
          const rect = node.getBoundingClientRect()
          const content = document.querySelector('.content').getBoundingClientRect()

          return {
            left: rect.left,
            right: rect.right,
            availableLeft: content.left,
            availableRight: content.right,
          }
        })

        assert.ok(
          actionBounds.left >= actionBounds.availableLeft &&
            actionBounds.right <= actionBounds.availableRight,
          `${engine.name()} at ${width}px: page actions extend outside the reading area`,
        )

        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: 'Search docs', exact: true }).click()
        await page.locator('#palette-query').fill('styling')

        const result = page.getByRole('option').first()

        await result.waitFor()

        const resultSize = await result
          .locator('.hit-label')
          .evaluate((node) => getComputedStyle(node).fontSize)

        assert.ok(parseFloat(resultSize) >= 17)
        await page.keyboard.press('Escape')
        await page.locator('#palette-query').waitFor({ state: 'detached' })
      }

      for (const [width, height] of [
        [320, 400],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height })
        await page.goto(`${base}/styling`)
        await page.locator('.doc-copy-toggle').waitFor()
        await page.keyboard.press('Control+k')

        const dialog = page.getByRole('dialog', { name: 'Search docs' })

        await dialog.getByRole('combobox').fill('styling')
        await dialog.getByRole('option').first().waitFor()

        const modal = await dialog.evaluate((node) => {
          const rect = node.getBoundingClientRect()
          const input = node.querySelector('input')!.getBoundingClientRect()
          const action = document.querySelector('.doc-copy-toggle')!.getBoundingClientRect()
          const hitCenter = (bounds: DOMRect) =>
            document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)

          return {
            xOffset: rect.x + rect.width / 2 - innerWidth / 2,
            yOffset: rect.y + rect.height / 2 - innerHeight / 2,
            fits:
              rect.left >= 0 &&
              rect.right <= innerWidth &&
              rect.top >= 0 &&
              rect.bottom <= innerHeight,
            inputIsOnTop: node.contains(hitCenter(input)),
            coversPageActions: node.parentElement!.contains(hitCenter(action)),
          }
        })
        const label = `${engine.name()} at ${width}×${height}`

        assert.ok(
          Math.abs(modal.xOffset) <= 1 && Math.abs(modal.yOffset) <= 1 && modal.fits,
          `${label}: the search dialog is off-center or extends beyond the viewport`,
        )
        assert.ok(
          modal.inputIsOnTop && modal.coversPageActions,
          `${label}: the search overlay is behind the page`,
        )

        await page.mouse.click(4, 4)
        await dialog.waitFor({ state: 'detached' })
      }

      await page.setViewportSize({ width: 1440, height: 900 })
      for (const path of ['/missing-guide', '/missing/nested/guide']) {
        await page.goto(`${base}${path}`)

        const article = page.getByRole('main')

        await article.getByRole('heading', { name: 'Page not found', level: 1 }).waitFor()
        await article.getByRole('link', { name: 'Go to the docs homepage' }).click()
        await article.getByRole('heading', { name: 'Octane Xplat', level: 1 }).waitFor()
      }

      await page.goto(`${base}/navigation#open-your-first-route`)

      const nav = page.getByRole('navigation', { name: 'Documentation' })
      const current = nav.getByRole('link', { name: 'Move between screens', exact: true })

      assert.equal(await current.getAttribute('href'), '/navigation')
      assert.equal(await current.getAttribute('aria-current'), 'page')
      await page.waitForFunction(() => {
        const viewport = document.getElementById('doc-content')
        const section = document.getElementById('open-your-first-route')

        return (
          viewport &&
          section &&
          viewport.scrollTop > 0 &&
          Math.abs(section.getBoundingClientRect().top - viewport.getBoundingClientRect().top) < 120
        )
      })

      await page.goto(`${base}/known-limits`)

      const mixedLink = page.getByRole('link', {
        name: '@octane-xplat/secure-storage native leaf',
        exact: true,
      })

      assert.equal(await mixedLink.getAttribute('href'), '/package-secure-storage#macos-appkit')
      await mixedLink.click()
      await page.waitForURL('**/package-secure-storage#macos-appkit')

      await page.setViewportSize({ width: 390, height: 812 })
      await page.getByRole('button', { name: 'Open menu', exact: true }).click()
      await page
        .getByRole('dialog', { name: 'Documentation menu' })
        .getByText('Search', { exact: true })
        .click()

      await page.waitForFunction(() => document.activeElement?.id === 'palette-query')
      await page.getByRole('combobox', { name: 'Search docs' }).fill('!!!')
      await page.getByText('No matches', { exact: true }).waitFor()
      assert.equal(await page.getByRole('option').count(), 0)
      await page.keyboard.press('Escape')
      await page.waitForFunction(
        () => document.activeElement?.getAttribute('aria-label') === 'Open menu',
      )

      assert.deepEqual(errors, [])
      console.log(
        `PASS ${engine.name()}: article widths, reading scale, touch targets, phone/tablet navigation and search`,
      )
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
