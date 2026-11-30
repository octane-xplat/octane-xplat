import type { Locator, Page } from 'playwright'
import { buttonScenarios } from '../scenarios/button.ts'
import { reviewMenu } from '../scenarios/review.ts'

type RecordObservation = (probe: string, step: string, value: unknown) => void

async function geometry(control: Locator) {
  return control.evaluate((element) => {
    const { width, height } = element.getBoundingClientRect()
    const style = getComputedStyle(element)

    return {
      width: Math.round(width * 10) / 10,
      height: Math.round(height * 10) / 10,
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      paddingInline: style.paddingInline,
      color: style.color,
      backgroundColor: style.backgroundColor,
    }
  })
}

async function focus(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement

    if (!element || element === document.body) {
      return null
    }

    return (
      element.getAttribute('aria-label') ??
      element.textContent?.trim() ??
      element.getAttribute('role')
    )
  })
}

/** Let the renderer commit after a dispatched input. */
export async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )
}

async function selector(page: Page, baseUrl: string, record: RecordObservation) {
  const url = `${baseUrl}/selector/review`
  const trigger = page.locator('[data-parity-key="review-selector"] [aria-haspopup="listbox"]')
  const listbox = page.getByRole('listbox')
  const disabled = page.getByRole('option', { name: 'Beta', exact: true })
  const value = page.locator('[data-parity-key="review-value"]')

  const readSelection = async () => ({
    open: (await listbox.count()) > 0,
    value: await value.textContent(),
    events: await page.evaluate(() => [...window.__parity.events]),
  })

  await page.goto(url)
  await trigger.waitFor()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  record('selector', 'initial-state', await readSelection())
  record('selector', 'closed-aria', await trigger.ariaSnapshot())
  record('selector', 'control-geometry', await geometry(page.locator('.review-selector-chrome')))
  await trigger.focus()
  await page.keyboard.press('ArrowDown')
  await settle(page)
  record('selector', 'keyboard-open', await readSelection())
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await settle(page)
  record('selector', 'keyboard-selection', await readSelection())
  record('selector', 'after-selection-aria', await trigger.ariaSnapshot())

  await page.goto(url)
  await trigger.click()
  await settle(page)
  record('selector', 'open-aria', (await listbox.count()) ? await listbox.ariaSnapshot() : null)
  const disabledVisible = await disabled.isVisible()

  if (disabledVisible) {
    await disabled.click({ force: true })
  }

  await settle(page)
  record('selector', 'disabled-pointer', { disabledVisible, ...(await readSelection()) })

  await page.goto(`${url}?keepValue`)
  await trigger.focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await settle(page)
  record('selector', 'controlled-rejected-selection', await readSelection())
}

async function menu(page: Page, baseUrl: string, record: RecordObservation) {
  const url = `${baseUrl}/dropdown-menu/review`
  const trigger = page.locator(
    '[data-parity-key="review-menu"] [aria-haspopup="menu"]:is(button, [role="button"])',
  )
  const menus = page.getByRole('menu')
  const nestedItem = page.getByRole('menuitem', { name: reviewMenu.nestedItem, exact: true })

  const state = async () => ({
    focus: await focus(page),
    menus: await menus.count(),
    nestedVisible: await nestedItem.isVisible(),
    events: await page.evaluate(() => [...window.__parity.events]),
  })

  await page.goto(url)
  await trigger.waitFor()
  record('dropdown-menu', 'initial-state', await state())
  await trigger.focus()
  await page.keyboard.press('ArrowDown')
  await settle(page)
  record('dropdown-menu', 'keyboard-open', await state())

  await page.goto(url)
  await trigger.click()
  await settle(page)
  record(
    'dropdown-menu',
    'open-aria',
    (await menus.count()) ? await menus.first().ariaSnapshot() : null,
  )
  await page.keyboard.press('Escape')
  await settle(page)
  record('dropdown-menu', 'root-escape', await state())

  await page.goto(url)
  await trigger.click()
  await settle(page)
  const submenu = page.getByRole('menuitem', { name: reviewMenu.submenu, exact: true })

  if (await submenu.isVisible()) {
    await submenu.focus()
  }

  await page.keyboard.press('ArrowRight')
  await settle(page)
  record('dropdown-menu', 'submenu-open', await state())
  await page.keyboard.press('Escape')
  await settle(page)
  record('dropdown-menu', 'submenu-escape', await state())
  await page.keyboard.press('Escape')
  await settle(page)
  record('dropdown-menu', 'second-escape', await state())

  await page.goto(`${url}?keepClosed`)
  await trigger.focus()
  await page.keyboard.press('ArrowDown')
  await settle(page)
  record('dropdown-menu', 'controlled-rejected-open', await state())
}

export async function runComponentReview(page: Page, baseUrl: string, record: RecordObservation) {
  await page.goto(`${baseUrl}/button`)
  await page.locator('[data-sameframe-key]').first().waitFor()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))

  for (const scenario of buttonScenarios) {
    const control = page.getByTestId(`button/${scenario.key}/control`)

    record('button-layout', scenario.key, await geometry(control))
  }

  await selector(page, baseUrl, record)
  await menu(page, baseUrl, record)
}
