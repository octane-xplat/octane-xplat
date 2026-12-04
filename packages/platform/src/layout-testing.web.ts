import { bindLayoutSurface } from './layout-measure.ts'
import type { LayoutSurface } from './layout-measure.ts'
import type { LayoutIssue, LayoutNode } from './layout-evidence.ts'

export { measureLayout } from './layout-measure.ts'
export type { LayoutSurface } from './layout-measure.ts'
export type { LayoutRequest, LayoutSnapshot } from './layout-evidence.ts'

/** Bind to a mounted browser Element. Selectors are evaluated inside that element. */
export function createLayoutSurface(source: unknown): LayoutSurface {
  if (!(source instanceof Element)) {
    throw new TypeError('Expected a browser Element for the layout surface')
  }

  const root = source
  return bindLayoutSurface(({ targets, facets }) => {
    const view = root.ownerDocument.defaultView
    const nodes: Record<string, LayoutNode> = Object.create(null)
    const issues: LayoutIssue[] = []
    if (!view || !root.isConnected) {
      return {
        profile: null,
        nodes,
        issues: [{ code: 'unavailable', message: 'Layout root is detached' }],
      }
    }

    const origin = root.getBoundingClientRect()
    for (const [name, selector] of Object.entries(targets)) {
      const matches = root.querySelectorAll(selector)
      const element = matches[0]
      if (matches.length !== 1 || !element) {
        issues.push({
          code: matches.length ? 'ambiguous' : 'missing',
          node: name,
          message: `Expected one match for ${selector}, found ${matches.length}`,
        })
        continue
      }

      const rect = facets.includes('frame') ? element.getBoundingClientRect() : undefined
      const style = facets.includes('fontSize') ? view.getComputedStyle(element) : undefined
      const fontSize = style ? Number.parseFloat(style.fontSize) : undefined
      nodes[name] = {
        selector,
        kind: element.localName,
        reading: {
          frame: rect && {
            x: rect.x - origin.x,
            y: rect.y - origin.y,
            width: rect.width,
            height: rect.height,
          },
          text:
            facets.includes('text') && element instanceof HTMLElement
              ? element.innerText
              : undefined,
          value:
            facets.includes('value') && 'value' in element && typeof element.value === 'string'
              ? element.value
              : undefined,
          placeholder: facets.includes('placeholder')
            ? (element.getAttribute('placeholder') ?? undefined)
            : undefined,
          fontSize: Number.isFinite(fontSize) ? fontSize : undefined,
        },
      }
    }

    return {
      profile: {
        renderer: 'browser-dom',
        runtime: view.navigator.userAgent,
        contentSize: { width: view.innerWidth, height: view.innerHeight },
        scale: view.devicePixelRatio,
      },
      nodes,
      issues,
    }
  })
}
