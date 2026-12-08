import { setThemePreference } from '@octane-xplat/ui'
import {
  NSApplication,
  NSAppearance,
  NSColor,
  NSColorSpace,
  type NSView,
} from '@octane-xplat/platform/macos'
import type { ProbeContext } from '../../../../../tools/probe/context'

export function setup(ctx: ProbeContext) {
  const app = NSApplication.sharedApplication
  const original = app.appearance
  ctx.onCleanup(() => {
    setThemePreference('system')
    app.appearance = original
  })
}

export async function appearance(ctx: ProbeContext, mode: 'light' | 'dark') {
  setThemePreference(mode)
  const expected = mode === 'dark' ? 'NSAppearanceNameDarkAqua' : 'NSAppearanceNameAqua'
  const app = NSApplication.sharedApplication
  app.appearance = NSAppearance.appearanceNamed(expected)
  const match = () =>
    app.effectiveAppearance.bestMatchFromAppearancesWithNames([
      'NSAppearanceNameAqua',
      'NSAppearanceNameDarkAqua',
    ])
  await ctx.waitFor(() => match() === expected, { timeout: 2000 })
  ctx.record(mode + ' appearance', match())
}

function hex(channels: number[]): string {
  return '#' + channels.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')
}

function nativeColor(view: NSView): string | null {
  const color = view.layer?.backgroundColor
  if (!color) {
    return null
  }
  const rgb = NSColor.colorWithCGColor(color).colorUsingColorSpace(NSColorSpace.sRGBColorSpace)
  const channels = [rgb.redComponent, rgb.greenComponent, rgb.blueComponent]
  if (rgb.alphaComponent !== 1) {
    channels.push(rgb.alphaComponent)
  }
  return hex(channels.map((channel) => channel * 255))
}

function firstChild(view: NSView): NSView {
  return view.subviews.firstObject
}

function nativeAx(node: NSView, key: string) {
  const value = Reflect.get(node, key)
  return typeof value === 'function' ? value.call(node) : value
}

export function read(ctx: ProbeContext, id: string) {
  const root = ctx.find(id)
  ctx.inspect(id)
  const track = firstChild(root)
  const fill = firstChild(track)
  return {
    colors: [nativeColor(track), nativeColor(fill)],
    frames: [track, fill].map((view) => [view.frame.size.width, view.frame.size.height]),
    ax: [
      'accessibilityRole',
      'accessibilityLabel',
      'accessibilityMinValue',
      'accessibilityValue',
      'accessibilityMaxValue',
    ].map((key) => nativeAx(root, key)),
  }
}
