import { inspectWebNode, webLayoutFrame } from './layout-readback.web.ts'
import type { LayoutInspectionNode } from './layout-inspection.ts'
import { bindLayoutSurface } from './layout-measure.ts'
import type { LayoutSurface } from './layout-measure.ts'
import type { LayoutIssue, LayoutNode } from './layout-evidence.ts'

export { inspectLayout, measureLayout } from './layout-measure.ts'
export type { LayoutSurface } from './layout-measure.ts'
export type { LayoutRequest, LayoutSnapshot } from './layout-evidence.ts'
export type {
  LayoutEvidence,
  LayoutInspection,
  LayoutInspectionFont,
  LayoutInspectionNode,
  LayoutInspectionPart,
  LayoutInspectionRequest,
  LayoutInspectionRun,
  LayoutStyleValue,
} from './layout-inspection.ts'

/** Bind to a mounted browser Element. Selectors are evaluated inside that element. */
export function createLayoutSurface(source: unknown): LayoutSurface {
  if (!(source instanceof Element)) {
    throw new TypeError('Expected a browser Element for the layout surface')
  }

  const root = source
  return bindLayoutSurface(({ targets, facets }, inspection) => {
    const view = root.ownerDocument.defaultView
    const nodes: Record<string, LayoutNode> = Object.create(null)
    const inspected: Record<string, LayoutInspectionNode> | undefined = inspection
      ? Object.create(null)
      : undefined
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

      const rect =
        inspection || facets.includes('frame') ? element.getBoundingClientRect() : undefined
      const style =
        inspection || facets.includes('fontSize') ? view.getComputedStyle(element) : undefined
      const fontSize =
        facets.includes('fontSize') && style ? Number.parseFloat(style.fontSize) : undefined
      if (inspected && inspection && rect && style) {
        inspected[name] = inspectWebNode(element, origin, rect, view, style, inspection)
      }
      nodes[name] = {
        selector,
        kind: element.localName,
        reading: {
          frame: rect && facets.includes('frame') ? webLayoutFrame(rect, origin) : undefined,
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
      inspection: inspected,
      fontStatus: inspection ? root.ownerDocument.fonts.status : undefined,
    }
  })
}
