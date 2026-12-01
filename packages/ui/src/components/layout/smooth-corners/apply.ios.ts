import { Color } from '@nativescript/core'
import { encodeSmoothCorners } from '@octane-xplat/nativescript-mason-core/smooth-corners-config'
import { writeMasonPath } from './mason-commands'
import { colorChannels } from './validation.ts'
import type { CornerOptions, SmoothCornersProps } from './props'

declare const CGPathCreateMutable: any
declare const CGPathMoveToPoint: any
declare const CGPathAddLineToPoint: any
declare const CGPathAddCurveToPoint: any
declare const CGPathAddArc: any
declare const CGPathCloseSubpath: any

declare function mason_smooth_corners_path(
  width: number,
  height: number,
  corners: Float64Array,
  cornersLength: number,
  output: Float64Array | null,
  outputLength: number,
): number

const rad = (deg: number) => (deg * Math.PI) / 180

function createShadowPath(width: number, height: number, options: CornerOptions): any {
  const corners = new Float64Array(encodeSmoothCorners(options))
  const length = mason_smooth_corners_path(width, height, corners, corners.length, null, 0)
  if (length === 0) {
    throw new Error('Mason could not generate the smooth shadow outline')
  }

  const commands = new Float64Array(length)
  if (mason_smooth_corners_path(width, height, corners, corners.length, commands, length) !== length) {
    throw new Error('Mason returned an incomplete smooth shadow outline')
  }

  const path = CGPathCreateMutable()
  writeMasonPath(commands, {
    moveTo: (x, y) => CGPathMoveToPoint(path, null, x, y),
    lineTo: (x, y) => CGPathAddLineToPoint(path, null, x, y),
    cubicTo: (x1, y1, x2, y2, x, y) => CGPathAddCurveToPoint(path, null, x1, y1, x2, y2, x, y),
    arcTo(cx, cy, radius, start, sweep) {
      CGPathAddArc(path, null, cx, cy, radius, rad(start), rad(start + sweep), sweep < 0)
    },
    close: () => CGPathCloseSubpath(path),
  })
  return path
}

/** The outer host is private to the component; clear its shadow before detaching. */
export function disposeSmoothShadow(view: any): void {
  const layer = view?.ios?.layer

  if (layer) {
    layer.shadowPath = null
    layer.shadowOpacity = 0
  }
}

/** Drop shadow on the outer view (a masked layer can't show its own). */
export function applySmoothShadow(view: any, props: SmoothCornersProps): void {
  const layer = view?.ios?.layer

  if (!layer) {
    return
  }

  const shadow = props.shadow

  if (!shadow) {
    layer.shadowPath = null
    layer.shadowOpacity = 0
    return
  }

  const size = view.getActualSize?.()

  if (!size || size.width <= 0 || size.height <= 0) {
    return
  }

  // Spread grows the outline, with the offset compensating for the larger box.
  const spread = shadow.spread ?? 0
  const w = size.width + spread * 2
  const h = size.height + spread * 2

  if (w <= 0 || h <= 0) {
    layer.shadowPath = null
    layer.shadowOpacity = 0
    return
  }

  layer.shadowPath = createShadowPath(w, h, props.corners)
  layer.shadowOffset = {
    width: (shadow.offsetX ?? 0) - spread,
    height: (shadow.offsetY ?? 0) - spread,
  }

  const [r, g, b, a] = colorChannels(shadow.color ?? '#000000')

  layer.shadowColor = new Color(Math.round(a * 255), r, g, b).ios.CGColor
  layer.shadowOpacity = shadow.opacity ?? 0.35
  layer.shadowRadius = shadow.blur ?? 0
}
