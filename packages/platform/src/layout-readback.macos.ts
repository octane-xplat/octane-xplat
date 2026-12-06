import { installedHost } from './appkit-host.ts'
import type { LayoutFrame } from './layout-evidence.ts'
import { observed, unavailable } from './layout-inspection.ts'
import type {
  LayoutInspectionFont,
  LayoutInspectionNode,
  LayoutInspectionPart,
  LayoutInspectionRequest,
  LayoutInspectionRun,
  LayoutStyleValue,
} from './layout-inspection.ts'
import {
  NSButton,
  NSClipView,
  NSColor,
  NSColorSpace,
  NSFont,
  NSFontAttributeName,
  NSFontManager,
  NSKernAttributeName,
  NSTextField,
  NSTextView,
  type NSRect,
  type NSView,
} from './types/macos.macos.ts'

const coreProperties = new Map<string, string>([
  ['padding-left', 'paddingLeft'],
  ['padding-inline-start', 'paddingInlineStart'],
  ['width', 'width'],
  ['color', 'color'],
  ['background-color', 'backgroundColor'],
  ['border-left-color', 'borderLeftColor'],
  ['border-left-width', 'borderLeftWidth'],
  ['border-radius', 'borderRadius'],
  ['font-family', 'fontFamily'],
  ['font-size', 'fontSize'],
  ['font-style', 'fontStyle'],
  ['font-weight', 'fontWeight'],
  ['white-space', 'whiteSpace'],
  ['letter-spacing', 'letterSpacing'],
  ['line-height', 'lineHeight'],
  ['overflow-x', 'overflowX'],
  ['overflow-y', 'overflowY'],
])

function styleValue(value: unknown): LayoutStyleValue | undefined {
  if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) {
    return value
  }
  if (typeof value !== 'object' || value === null) {
    return undefined
  }
  if (
    'value' in value &&
    typeof value.value === 'number' &&
    Number.isFinite(value.value) &&
    'unit' in value &&
    typeof value.unit === 'string'
  ) {
    return { value: value.value, unit: value.unit }
  }
  if ('hex' in value && typeof value.hex === 'string') {
    return value.hex
  }
}

function localRect(rect: NSRect): LayoutFrame {
  return {
    x: rect.origin.x,
    y: rect.origin.y,
    width: rect.size.width,
    height: rect.size.height,
  }
}

export function appKitLayoutFrame(rect: NSRect, root: NSView): LayoutFrame {
  const origin = root.bounds
  return {
    x: rect.origin.x - origin.origin.x,
    y: root.flipped
      ? rect.origin.y - origin.origin.y
      : origin.origin.y + origin.size.height - rect.origin.y - rect.size.height,
    width: rect.size.width,
    height: rect.size.height,
  }
}

function fontReading(font: NSFont): LayoutInspectionFont {
  return {
    family: font.familyName,
    face: font.fontName,
    size: font.pointSize,
    nativeWeight: NSFontManager.sharedFontManager.weightOfFont(font),
  }
}

function inspectText(view: NSView, root: NSView): NonNullable<LayoutInspectionNode['text']> {
  const control =
    view instanceof NSTextField || view instanceof NSTextView || view instanceof NSButton
      ? view
      : undefined
  const font = control?.font
  const attributed =
    view instanceof NSTextField
      ? view.attributedStringValue
      : view instanceof NSButton
        ? view.attributedTitle
        : view instanceof NSTextView
          ? view.textStorage
          : undefined
  const runs: LayoutInspectionRun[] = []
  const count = Math.min(attributed?.length ?? 0, 128)
  let previousFont: NSFont | null = null
  for (let i = 0; attributed && i < count; i++) {
    const attributes = attributed.attributesAtIndexEffectiveRange(i, null)
    const runFont: unknown = attributes.objectForKey(NSFontAttributeName)
    const kernValue: unknown = attributes.objectForKey(NSKernAttributeName)
    const kern = typeof kernValue === 'number' && Number.isFinite(kernValue) ? kernValue : null
    const effectiveFont = runFont instanceof NSFont ? runFont : null
    const previous = runs.at(-1)
    const sameFont =
      effectiveFont === previousFont ||
      (effectiveFont !== null && previousFont !== null && effectiveFont.isEqual(previousFont))
    if (previous && sameFont && kern === previous.kern) {
      runs[runs.length - 1] = { ...previous, end: i + 1 }
    } else {
      runs.push({
        start: i,
        end: i + 1,
        font: effectiveFont ? fontReading(effectiveFont) : null,
        kern,
      })
      previousFont = effectiveFont
    }
  }
  const cell = view instanceof NSTextField ? view.cell : undefined
  return {
    controlFont: font
      ? observed('appkit-control-font', fontReading(font))
      : unavailable('no-control-font'),
    runs: attributed
      ? observed('appkit-attributed-input', runs)
      : unavailable('no-attributed-text-input'),
    titleBounds: cell
      ? observed(
          'appkit-cell-title-rect',
          appKitLayoutFrame(
            view.convertRectToView(cell.titleRectForBounds(view.bounds), root),
            root,
          ),
        )
      : unavailable('no-text-field-cell'),
    actualFonts: unavailable('post-shaping-fonts-not-exposed'),
    baselines: unavailable('native-baselines-not-exposed-by-this-reader'),
    truncated: count < (attributed?.length ?? 0) || undefined,
  }
}

function inspectSurface(
  native: NSView,
  editor: NSView,
  root: NSView,
): Pick<LayoutInspectionNode, 'surface' | 'surfaceTruncated'> {
  const parts: LayoutInspectionPart[] = []
  const presentation = installedHost()?.inspectPresentationPart
  function append(view: NSView, depth: number, role: LayoutInspectionPart['role']) {
    const layer = view.layer
    if (!layer) {
      return
    }
    const properties: Record<string, string | number | boolean | null> = {
      borderWidth: layer.borderWidth,
      cornerRadius: layer.cornerRadius,
      masksToBounds: layer.masksToBounds,
      hasMask: Boolean(layer.mask),
    }
    const fill = layer.backgroundColor
    const border = layer.borderColor
    for (const [key, color] of [
      ['fillSRGB', fill],
      ['borderSRGB', border],
    ] as const) {
      if (!color) {
        properties[key] = null
        continue
      }
      const rgb = NSColor.colorWithCGColor(color)?.colorUsingColorSpace(NSColorSpace.sRGBColorSpace)
      if (rgb) {
        properties[key] = [
          rgb.redComponent,
          rgb.greenComponent,
          rgb.blueComponent,
          rgb.alphaComponent,
        ].join(' ')
      }
    }
    parts.push({
      role,
      depth,
      kind: view.constructor.name,
      boundsInSurface: appKitLayoutFrame(view.convertRectToView(view.bounds, root), root),
      layerBounds: localRect(layer.bounds),
      properties,
    })
  }

  if (editor !== native && !editor.isEqual(native)) {
    append(editor, 0, 'editor')
    const clip = editor.superview
    if (clip instanceof NSClipView) {
      append(clip, 0, 'viewport-clip')
    }
  }
  let view: NSView | null = native
  for (let depth = 0; view && depth <= 12; depth++, view = view.superview) {
    append(
      view,
      depth,
      presentation?.(view) ??
        (depth === 0 ? 'host' : view instanceof NSClipView ? 'viewport-clip' : 'ancestor'),
    )
  }
  return {
    surface: parts.length ? observed('appkit-layer-model', parts) : unavailable('no-layer-model'),
    surfaceTruncated: view !== null || undefined,
  }
}

export function inspectAppKitNode(
  native: NSView,
  view: NSView,
  root: NSView,
  layout: LayoutFrame,
  coreStyle: object,
  paddingLeft: unknown,
  request: LayoutInspectionRequest,
): LayoutInspectionNode {
  const resolved = Object.fromEntries(
    request.properties.map((name) => {
      const property = coreProperties.get(name)
      const value = property ? styleValue(Reflect.get(coreStyle, property)) : undefined
      return [
        name,
        value === undefined
          ? unavailable(property ? 'core-value-unset' : 'core-property-not-read')
          : observed('core-style', value),
      ]
    }),
  )
  const padding = styleValue(paddingLeft)
  return {
    geometry: {
      layout: observed('appkit-alignment-rect', layout),
      host: observed(
        'appkit-host-frame',
        appKitLayoutFrame(native.superview.convertRectToView(native.frame, root), root),
      ),
    },
    resolved,
    applied: request.properties.includes('padding-left')
      ? {
          'padding-left':
            paddingLeft === null
              ? observed('mason-leaf-style', null)
              : padding === undefined
                ? unavailable('no-readable-mason-leaf-style')
                : observed('mason-leaf-style', padding),
        }
      : undefined,
    text: request.include?.includes('text') ? inspectText(view, root) : undefined,
    ...(request.include?.includes('surface') ? inspectSurface(native, view, root) : undefined),
  }
}
