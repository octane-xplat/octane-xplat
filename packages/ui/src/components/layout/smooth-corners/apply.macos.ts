import { NSThread, type CAShapeLayer as AppKitShapeLayer } from '@octane-xplat/platform/macos'
import { packMasonCorners, writeMasonPath } from './mason-commands'
import { colorChannels } from './validation.ts'
import type { CornerOptions, SmoothCornersProps } from './props'

declare const CGPathCreateMutable: any
declare const CGPathMoveToPoint: any
declare const CGPathAddLineToPoint: any
declare const CGPathAddCurveToPoint: any
declare const CGPathAddArc: any
declare const CGPathCloseSubpath: any
declare const CAShapeLayer: any
declare const NSColor: any
declare const NSMakeSize: any

function colorValue(input: string | undefined): any {
  const [r, g, b, a] = colorChannels(input ?? '#000000')

  return NSColor.colorWithSRGBRedGreenBlueAlpha(r / 255, g / 255, b / 255, a)
}

export type AppKitCornerPath = NonNullable<AppKitShapeLayer['path']>

/** Mason uses y-down coordinates. Mirror them once into AppKit layer space. */
export function createMasonCornerPath(
  width: number,
  height: number,
  options: CornerOptions,
  offset = 0,
): AppKitCornerPath {
  const host = NSThread.mainThread.threadDictionary.objectForKey('xplatMasonHost')
  const commands = host?.performSelectorWithObjectWithObject(
    'invoke:args:',
    'smoothCornerPath',
    [width, height, packMasonCorners(options)],
  )
  if (!commands) {
    throw new Error('AppKit could not get smooth corner geometry from Mason')
  }

  const values = Array.from({ length: Number(commands.count) }, (_, index) =>
    Number(commands.objectAtIndex(index)),
  )
  const path = CGPathCreateMutable()
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  writeMasonPath(values, {
    moveTo: (x, y) => CGPathMoveToPoint(path, null, x + offset, height - y + offset),
    lineTo: (x, y) => CGPathAddLineToPoint(path, null, x + offset, height - y + offset),
    cubicTo: (x1, y1, x2, y2, x, y) =>
      CGPathAddCurveToPoint(
        path, null, x1 + offset, height - y1 + offset, x2 + offset, height - y2 + offset,
        x + offset, height - y + offset,
      ),
    arcTo(cx, cy, radius, start, sweep) {
      CGPathAddArc(
        path, null, cx + offset, height - cy + offset, radius, rad(-start), rad(-start - sweep), sweep > 0,
      )
    },
    close: () => CGPathCloseSubpath(path),
  })
  return path
}

const MASK_KEY = '__smoothMask'
const BORDER_KEY = '__smoothBorder'

export function applySmoothClip(
  view: any,
  w: number,
  h: number,
  props: SmoothCornersProps,
  clip = true,
): void {
  if (view && !clip) {
    if (view.layer && view.layer.mask === view[MASK_KEY]) {
      view.layer.mask = null
    }

    return
  }

  if (!view || w <= 0 || h <= 0) {
    return
  }

  view.wantsLayer = true

  const path = createMasonCornerPath(w, h, props.corners)

  let mask = view[MASK_KEY] as any

  if (!mask) {
    mask = CAShapeLayer.new()
    view[MASK_KEY] = mask
  }

  mask.frame = view.layer.bounds
  mask.path = path
  view.layer.mask = mask

  let borderLayer = view[BORDER_KEY] as any
  const border = props.border

  if (border && border.width > 0 && border.color) {
    if (!borderLayer) {
      borderLayer = CAShapeLayer.new()
      view[BORDER_KEY] = borderLayer
      view.layer.addSublayer(borderLayer)
    }

    borderLayer.frame = view.layer.bounds
    borderLayer.path = path
    borderLayer.fillColor = null
    borderLayer.strokeColor = colorValue(border.color).CGColor
    borderLayer.lineWidth = border.width * 2
  } else if (borderLayer) {
    borderLayer.removeFromSuperlayer()
    view[BORDER_KEY] = null
  }
}

export function applySmoothShadow(
  view: any,
  w: number,
  h: number,
  props: SmoothCornersProps,
): void {
  if (!view) {
    return
  }

  view.wantsLayer = true

  const layer = view.layer
  const shadow = props.shadow

  if (!shadow || w <= 0 || h <= 0) {
    layer.shadowOpacity = 0
    layer.shadowPath = null
    return
  }

  const spread = shadow.spread ?? 0
  const gw = spread !== 0 ? w + spread * 2 : w
  const gh = spread !== 0 ? h + spread * 2 : h

  if (gw <= 0 || gh <= 0) {
    layer.shadowPath = null
    layer.shadowOpacity = 0
    return
  }

  const path = createMasonCornerPath(gw, gh, props.corners)

  layer.shadowPath = path
  layer.shadowColor = colorValue(shadow.color).CGColor
  layer.shadowOpacity = shadow.opacity ?? 0.35
  layer.shadowRadius = shadow.blur ?? 0

  const ox = shadow.offsetX ?? 0
  // y-up shadow offsets invert vertically vs CSS.
  const oy = -(shadow.offsetY ?? 0)

  layer.shadowOffset = NSMakeSize
    ? NSMakeSize(spread !== 0 ? -spread + ox : ox, spread !== 0 ? -spread + oy : oy)
    : { width: ox, height: oy }
}
