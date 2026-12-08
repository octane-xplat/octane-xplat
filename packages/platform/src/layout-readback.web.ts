import { observed, unavailable } from './layout-inspection.ts'
import type {
  LayoutInspectionNode,
  LayoutInspectionPart,
  LayoutInspectionRequest,
} from './layout-inspection.ts'
import type { LayoutFrame } from './layout-evidence.ts'

const paintProperties = [
  'background-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-radius',
  'overflow-x',
  'overflow-y',
  'clip-path',
  'mask-image',
] as const

function surfacePart(
  element: Element,
  style: CSSStyleDeclaration,
  role: LayoutInspectionPart['role'],
  depth: number,
  origin: DOMRect,
): LayoutInspectionPart {
  return {
    role,
    depth,
    kind: element.localName,
    boundsInSurface:
      role === 'backdrop' ? undefined : webLayoutFrame(element.getBoundingClientRect(), origin),
    properties: Object.fromEntries(
      paintProperties.map((key) => [key, style.getPropertyValue(key)]),
    ),
  }
}

export function webLayoutFrame(rect: DOMRect, origin: DOMRect): LayoutFrame {
  return {
    x: rect.x - origin.x,
    y: rect.y - origin.y,
    width: rect.width,
    height: rect.height,
  }
}

export function inspectWebNode(
  element: Element,
  origin: DOMRect,
  rect: DOMRect,
  view: Window,
  style: CSSStyleDeclaration,
  request: LayoutInspectionRequest,
): LayoutInspectionNode {
  const resolved = Object.fromEntries(
    request.properties.map((name) => {
      const value = style.getPropertyValue(name)
      if (value.length > 512) {
        return [name, unavailable('cssom-value-too-long')]
      }
      return [name, value ? observed('cssom', value) : unavailable('cssom-value-empty')]
    }),
  )
  let text: LayoutInspectionNode['text']
  if (request.include?.includes('text')) {
    const document = element.ownerDocument
    const range = document.createRange()
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const fragments: LayoutFrame[] = []
    let textNode = walker.nextNode()
    let truncated = false
    for (let visited = 0; textNode; textNode = walker.nextNode(), visited++) {
      if (visited === 64 || fragments.length === 64) {
        truncated = true
        break
      }
      range.selectNodeContents(textNode)
      const rects = range.getClientRects()
      const available = 64 - fragments.length
      for (let i = 0; i < Math.min(available, rects.length); i++) {
        const fragment = rects.item(i)
        if (fragment) {
          fragments.push(webLayoutFrame(fragment, origin))
        }
      }
      if (rects.length > available) {
        truncated = true
        break
      }
    }
    text = {
      fragments: fragments.length
        ? observed('dom-text-range', fragments)
        : unavailable('no-dom-text-fragments'),
      actualFonts: unavailable('requires-chromium-devtools'),
      baselines: unavailable('dom-baselines-not-exposed'),
      truncated: truncated || undefined,
    }
  }

  let surface: LayoutInspectionNode['surface']
  let surfaceTruncated: boolean | undefined
  if (request.include?.includes('surface')) {
    const parts = [surfacePart(element, style, 'host', 0, origin)]
    if (element.localName === 'dialog' && element.matches(':modal')) {
      parts.push(
        surfacePart(element, view.getComputedStyle(element, '::backdrop'), 'backdrop', 0, origin),
      )
    }
    let ancestor = element.parentElement
    for (let depth = 1; ancestor && depth <= 12; depth++, ancestor = ancestor.parentElement) {
      const parentStyle = view.getComputedStyle(ancestor)
      if (
        parentStyle.overflowX !== 'visible' ||
        parentStyle.overflowY !== 'visible' ||
        parentStyle.clipPath !== 'none' ||
        parentStyle.maskImage !== 'none'
      ) {
        parts.push(surfacePart(ancestor, parentStyle, 'ancestor', depth, origin))
      }
    }
    surfaceTruncated = ancestor !== null || undefined
    surface = observed('cssom-paint-inputs', parts)
  }

  return {
    geometry: { layout: observed('dom-client-rect', webLayoutFrame(rect, origin)) },
    resolved,
    text,
    surface,
    surfaceTruncated,
  }
}
