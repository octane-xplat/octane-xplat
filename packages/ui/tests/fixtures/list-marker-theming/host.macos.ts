import {
  NSApplication,
  NSAppearance,
  NSColor,
  NSColorSpace,
  NSTextField,
  type NSView,
} from '@octane-xplat/platform/macos'
import type { ProbeContext } from '../../../../../tools/probe/context'

export async function setAppearance(ctx: ProbeContext, mode: 'light' | 'dark') {
  const app = NSApplication.sharedApplication
  const expected = mode === 'dark' ? 'NSAppearanceNameDarkAqua' : 'NSAppearanceNameAqua'
  app.appearance = NSAppearance.appearanceNamed(expected)
  const actual = await ctx.waitFor(() => {
    const name = app.effectiveAppearance.bestMatchFromAppearancesWithNames([
      'NSAppearanceNameAqua',
      'NSAppearanceNameDarkAqua',
    ])
    return name === expected ? name : null
  })
  ctx.record(`${mode} appearance`, actual)
  ctx.assert('AppKit remains inactive', app.active, false)
}

export function defaultColor(_ctx: ProbeContext, mode: 'light' | 'dark') {
  return mode === 'light' ? [10, 19, 23, 255] : [223, 226, 229, 255]
}

function rgba(color?: NSColor | null) {
  const rgb = color?.colorUsingColorSpace(NSColorSpace.sRGBColorSpace)
  return rgb
    ? [rgb.redComponent, rgb.greenComponent, rgb.blueComponent, rgb.alphaComponent].map(
        (channel) => Math.round(channel * 255),
      )
    : null
}

export function readMarker(ctx: ProbeContext, id: string, style: 'disc' | 'circle' | 'decimal') {
  const root: NSView = ctx.find(id)
  const row = root.subviews.firstObject
  const marker = row.subviews.firstObject
  if (style === 'decimal') {
    if (!(marker instanceof NSTextField)) {
      throw new Error(`Expected a native label for ${id}`)
    }
    return { color: rgba(marker.textColor), text: marker.stringValue }
  }

  const shape = marker.subviews.firstObject
  const layer = shape.layer
  const color = style === 'circle' ? layer?.borderColor : layer?.backgroundColor
  return {
    color: rgba(color ? NSColor.colorWithCGColor(color) : null),
    size: [shape.frame.size.width, shape.frame.size.height],
    borderWidth: layer?.borderWidth,
  }
}
