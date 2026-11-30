/** @jsxImportSource @octane-xplat/jsx/dom */
// @vitest-environment jsdom
import { act, createRoot } from 'octane'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../theme/theme-scheme', () => ({ useThemeScheme: () => 'light' }))

import { Tooltip } from './Tooltip.web.tsrx'

describe('Tooltip shared layer', () => {
  it('leaves focus on the next control when the tooltip closes on blur', () => {
    const container = document.createElement('div')
    const next = document.createElement('button')
    document.body.append(container, next)
    const root = createRoot(container)

    try {
      act(() => root.render(Tooltip, { trigger: <button>Help</button>, content: 'A hint' }))
      act(() => container.querySelector('button')!.focus())
      expect(document.querySelector('[role="tooltip"]')).not.toBeNull()

      act(() => next.focus())

      expect(document.activeElement).toBe(next)
      expect(document.querySelector('[role="tooltip"]')).toBeNull()
    } finally {
      act(() => root.unmount())
      container.remove()
      next.remove()
    }
  })

  it('anchors a named tooltip on focus, updates content, and dismisses with Escape', () => {
    const container = document.createElement('div')

    document.body.append(container)

    const root = createRoot(container)

    try {
      act(() => root.render(Tooltip, { trigger: <button>Help</button>, content: 'First' }))

      const button = container.querySelector('button')!

      act(() => button.focus())

      const panel = document.querySelector('[role="tooltip"]')!

      expect(panel?.textContent).toBe('First')
      expect(button.getAttribute('aria-describedby')).toBe(panel.id)
      expect(
        (container.firstElementChild as HTMLElement).style.getPropertyValue('anchor-name'),
      ).toContain('--xplat-layer-')

      act(() => root.render(Tooltip, { trigger: <button>Help</button>, content: 'Second' }))
      expect(document.querySelector('[role="tooltip"]')?.textContent).toBe('Second')
      act(() =>
        button.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        ),
      )

      expect(document.querySelector('[role="tooltip"]')).toBeNull()
      expect(button.hasAttribute('aria-describedby')).toBe(false)
    } finally {
      act(() => root.unmount())
      container.remove()
    }
  })
})
