import Gtk from 'gi://Gtk?version=4.0'
import Gdk from 'gi://Gdk?version=4.0'
import Gsk from 'gi://Gsk?version=4.0'
import Graphene from 'gi://Graphene'
import { gtkStyleCss, type GtkStyleOptions } from './style-css.js'

type Style = Record<string, unknown>
type Rgba = Gdk.RGBA

export interface GtkCornerPath {
  in_fill(point: unknown, rule: number): boolean
}

export interface GtkCornerShadow {
  color: string
  offsetX: number
  offsetY: number
  blur: number
  spread: number
  inset?: boolean
}

export interface GtkCornerPaintOptions {
  border?: { width: number; color: string }
  shadow?: GtkCornerShadow
}

interface CornerBox {
  x: number
  y: number
  width: number
  height: number
}

// Keep native layout widths, padding, and foreground paint. GTK otherwise
// snapshots these properties as CSS paint before the widget vfunc runs.
function clearGtkCornerChrome(style: Style, border: boolean, outline: boolean): Style {
  return {
    ...style,
    background: 'none',
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    ...(border && {
      borderColor: 'transparent',
      borderTopColor: 'transparent',
      borderRightColor: 'transparent',
      borderBottomColor: 'transparent',
      borderLeftColor: 'transparent',
    }),
    ...(outline && { outline: 'none', outlineStyle: 'none' }),
    borderRadius: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    boxShadow: 'none',
  }
}

function colorValue(value: unknown): Rgba | undefined {
  if (typeof value !== 'string') {
    return
  }
  const color = new Gdk.RGBA()
  return color.parse(value) ? color : undefined
}

function backgroundStyle(style: Style): Style {
  const { background, backgroundColor, backgroundImage, backgroundPosition, backgroundRepeat, backgroundSize, color } = style
  return background == null && backgroundColor == null && backgroundImage == null
    ? {}
    : { background, backgroundColor, backgroundImage, backgroundPosition, backgroundRepeat, backgroundSize, color }
}

const cssLength = /^[+-]?(?:\d*\.)?\d+(?:px|dip)?$/
const cssWords = /(?:[^\s()]+\([^()]*\)|[^\s()]+)/g

function length(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined
  }
  if (typeof value === 'string' && cssLength.test(value)) {
    return Number.parseFloat(value)
  }
}

type ShadowPaint = Omit<GtkCornerShadow, 'color'> & { color: Rgba }

function cssShadows(input: unknown, currentColor: Rgba | undefined): ShadowPaint[] {
  if (typeof input !== 'string' || input === 'none') {
    return []
  }

  return input.split(/,(?![^()]*\))/).flatMap((shadow) => {
    const lengths: number[] = []
    let color = currentColor
    let inset = false
    for (const word of shadow.match(cssWords) ?? []) {
      const amount = length(word)
      if (word === 'inset') {
        inset = true
      } else if (amount !== undefined) {
        lengths.push(amount)
      } else {
        color = word.toLowerCase() === 'currentcolor' ? currentColor : colorValue(word)
        if (!color) {
          return []
        }
      }
    }
    const [offsetX, offsetY, blur = 0, spread = 0] = lengths
    if (lengths.length < 2 || lengths.length > 4 || blur < 0 || !color) {
      return []
    }
    return [{ offsetX, offsetY, blur, spread, color, inset }]
  })
}

function solidOutline(style: Style, currentColor: Rgba | undefined) {
  const shorthand = typeof style.outline === 'string' ? style.outline.match(cssWords) ?? [] : []
  const styleName = style.outlineStyle ?? shorthand.find((word) => word === 'solid')
  const width = length(style.outlineWidth) ?? shorthand.map(length).find((amount) => amount !== undefined)
  if (styleName !== 'solid' || width === undefined || width <= 0) {
    return
  }

  const colorName = style.outlineColor ?? shorthand.find((word) => word !== 'solid' && length(word) === undefined)
  const color = colorName == null || String(colorName).toLowerCase() === 'currentcolor'
    ? currentColor
    : colorValue(colorName)
  if (color) {
    return { width, color, offset: length(style.outlineOffset) ?? 0 }
  }
}

function invertPath(path: GtkCornerPath | null, width: number, height: number, pad: number) {
  const builder = Gsk.PathBuilder.new()
  builder.add_rect(new Graphene.Rect().init(-pad, -pad, width + pad * 2, height + pad * 2))
  if (path) {
    builder.add_path(path)
  }
  return builder.to_path()
}

export function createGtkCornerPaint(
  widget: Gtk.Widget,
  pathFor: (width: number, height: number) => GtkCornerPath | null,
  paint?: GtkCornerPaintOptions,
) {
  let borderBox: CornerBox | undefined
  const paths = new Map<string, GtkCornerPath | null>()
  let clip: 'shape' | 'rectangle' | undefined
  let borderColor: Rgba | undefined
  let explicitWidth: number | undefined
  let shadows: ShadowPaint[] = []
  let outline: ReturnType<typeof solidOutline>
  let proxy: Gtk.Box | undefined
  let provider: Gtk.CssProvider | undefined
  let backgroundCss = ''

  function geometry() {
    const context = widget.get_style_context()
    const b = context.get_border()
    const p = context.get_padding()
    const x = -(b.left + p.left)
    const y = -(b.top + p.top)
    const width = widget.get_width() - x + b.right + p.right
    const height = widget.get_height() - y + b.bottom + p.bottom
    if (boxChanged(x, y, width, height)) {
      borderBox = { x, y, width, height }
      paths.clear()
    }
    return { x, y, width, height, borders: b }
  }

  function boxChanged(x: number, y: number, width: number, height: number) {
    return borderBox?.x !== x || borderBox.y !== y ||
      borderBox.width !== width || borderBox.height !== height
  }

  function pathKey(width: number, height: number) {
    return `${width}x${height}`
  }

  function path(width: number, height: number) {
    if (width <= 0 || height <= 0) {
      return null
    }
    const key = pathKey(width, height)
    if (!paths.has(key)) {
      paths.set(key, pathFor(width, height))
    }
    return paths.get(key) ?? null
  }

  function updateStyle(style: Style, options?: GtkStyleOptions) {
    const overflowX = style.overflowX ?? style.overflow
    const overflowY = style.overflowY ?? style.overflow
    clip = overflowX === 'hidden' && overflowY === 'hidden'
      ? 'shape'
      : overflowX === 'clip' && overflowY === 'clip' ? 'rectangle' : undefined
    const currentColor = colorValue(style.color) ?? widget.get_color()
    const candidate = style.borderColor ?? style.borderTopColor
    const sides = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor]
    const widths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth]
    const commonWidth = length(style.borderWidth) ?? 0
    const topWidth = length(widths[0]) ?? commonWidth
    const uniformWidth = widths.every((value) => (length(value) ?? commonWidth) === topWidth)
    const solid = style.borderStyle == null || style.borderStyle === 'solid'
    const uniformColor = sides.every((value) => value == null || value === candidate)
    borderColor = paint?.border
      ? colorValue(paint.border.color)
      : solid && uniformWidth && uniformColor
        ? colorValue(candidate) ?? currentColor
        : undefined
    explicitWidth = paint?.border?.width
    const ownShadow = colorValue(paint?.shadow?.color)
    shadows = paint?.shadow && ownShadow
      ? [{ ...paint.shadow, color: ownShadow }]
      : cssShadows(style.boxShadow, currentColor).reverse()
    outline = solidOutline(style, currentColor)
    // Style animations can change the spread and outline offset every
    // frame. Retain only the base contour across style changes.
    const base = borderBox && pathKey(borderBox.width, borderBox.height)
    for (const key of paths.keys()) {
      if (key !== base) {
        paths.delete(key)
      }
    }

    // A proxy style context retains GTK's gradient and image paint routines.
    const next = gtkStyleCss('.xplat-corner-background', backgroundStyle(style), 'masonview', {
      resolveUrl: options?.resolveUrl,
      onWarn: options?.onWarn,
    })
    if (next !== backgroundCss) {
      backgroundCss = next
      if (!next) {
        proxy = undefined
        provider = undefined
      } else {
        if (!proxy) {
          proxy = new Gtk.Box()
          proxy.add_css_class('xplat-corner-background')
          provider = new Gtk.CssProvider()
          proxy.get_style_context().add_provider(provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)
        }
        provider?.load_from_string(next)
      }
    }
    return clearGtkCornerChrome(style, borderColor !== undefined, outline !== undefined)
  }

  function snapshotShadow(snapshot: any, silhouette: GtkCornerPath, width: number, height: number, shadow: ShadowPaint) {
    const inset = shadow.inset === true
    const grow = inset ? -shadow.spread : shadow.spread
    const shadowWidth = Math.max(0, width + grow * 2)
    const shadowHeight = Math.max(0, height + grow * 2)
    const caster = path(shadowWidth, shadowHeight)
    if (!inset && !caster) {
      return
    }
    const pad = Math.abs(shadow.offsetX) + Math.abs(shadow.offsetY) +
      Math.abs(shadow.spread) + shadow.blur * 4 + 1
    const winding = Gsk.FillRule.WINDING
    const evenOdd = Gsk.FillRule.EVEN_ODD

    snapshot.push_fill(inset ? silhouette : invertPath(silhouette, width, height, pad), inset ? winding : evenOdd)
    if (shadow.blur > 0) {
      snapshot.push_blur(shadow.blur)
    }
    snapshot.save()
    snapshot.translate(new Graphene.Point({ x: shadow.offsetX - grow, y: shadow.offsetY - grow }))
    if (inset) {
      snapshot.append_fill(invertPath(caster, shadowWidth, shadowHeight, pad), evenOdd, shadow.color)
    } else {
      snapshot.append_fill(caster, winding, shadow.color)
    }
    snapshot.restore()
    if (shadow.blur > 0) {
      snapshot.pop()
    }
    snapshot.pop()
  }

  function snapshot(snapshot: any, paintChildren: () => void) {
    const { x, y, width, height, borders } = geometry()
    const silhouette = path(width, height)
    if (!silhouette) {
      paintChildren()
      return
    }

    snapshot.save()
    snapshot.translate(new Graphene.Point({ x, y }))
    for (const shadow of shadows) {
      if (!shadow.inset) {
        snapshotShadow(snapshot, silhouette, width, height, shadow)
      }
    }

    const visibleBorder = explicitWidth ??
      (borders.top === borders.left && borders.top === borders.right && borders.top === borders.bottom
        ? borders.top
        : 0)
    snapshot.push_fill(silhouette, Gsk.FillRule.WINDING)
    if (proxy) {
      snapshot.render_background(proxy.get_style_context(), 0, 0, width, height)
    }
    for (const shadow of shadows) {
      if (shadow.inset) {
        snapshotShadow(snapshot, silhouette, width, height, shadow)
      }
    }
    if (visibleBorder > 0 && borderColor) {
      snapshot.append_stroke(silhouette, Gsk.Stroke.new(visibleBorder * 2), borderColor)
    }
    if (clip !== 'shape') {
      snapshot.pop()
    }
    if (clip === 'rectangle') {
      // GTK's ordinary overflow clip uses the padding box.
      snapshot.push_clip(new Graphene.Rect().init(
        borders.left,
        borders.top,
        Math.max(0, width - borders.left - borders.right),
        Math.max(0, height - borders.top - borders.bottom),
      ))
    }
    snapshot.translate(new Graphene.Point({ x: -x, y: -y }))
    paintChildren()
    if (clip) {
      snapshot.pop()
    }
    snapshot.restore()

    if (outline) {
      const grow = outline.offset + outline.width / 2
      const contour = path(width + grow * 2, height + grow * 2)
      if (contour) {
        snapshot.save()
        snapshot.translate(new Graphene.Point({ x: x - grow, y: y - grow }))
        snapshot.append_stroke(contour, Gsk.Stroke.new(outline.width), outline.color)
        snapshot.restore()
      }
    }
  }

  function contains(x: number, y: number) {
    if (clip !== 'shape') {
      return
    }
    const box = geometry()
    return path(box.width, box.height)?.in_fill(
      new Graphene.Point({ x: x - box.x, y: y - box.y }),
      Gsk.FillRule.WINDING,
    )
  }

  return { updateStyle, snapshot, contains }
}

export type GtkCornerPaint = ReturnType<typeof createGtkCornerPaint>
