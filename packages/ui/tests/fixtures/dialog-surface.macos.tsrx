/** @jsxImportSource @octane-xplat/jsx */
import {
  NSApplication,
  NSAppearance,
  NSColor,
  NSScrollView,
  type NSView,
} from '@octane-xplat/platform/macos'
import { Dialog, setThemePreference, SmoothCorners, TextInput, View } from '@octane-xplat/ui'
import { useState } from 'octane'
import type { ProbeContext } from '../../../../tools/probe/context'

interface Options {
  open: boolean
  custom?: boolean
  tall?: boolean
}

let update: (options: Options) => void

export default function DialogSurface(props: { dark: boolean }) {
  const [options, setOptions] = useState<Options>({ open: false })
  update = setOptions

  return (
    <View>
      <TextInput id="surface-opener" label="Opener" />
      <Dialog
        id="surface-dialog"
        accessibilityLabel="Share list"
        isOpen={options.open}
        width={286}
        maxHeight={200}
        padding={0}
        surface={options.custom ? 'custom' : undefined}
        backdropOpacity={options.custom ? 0.32 : undefined}
      >
        <View style={{ padding: 12 }}>
          <SmoothCorners
            id="surface-stroke"
            corners={20}
            shadow={{ blur: 8, opacity: 0.24 }}
            style={{ backgroundColor: props.dark ? '#696969' : '#bdbdbd', padding: 0.5 }}
          >
            <SmoothCorners
              id="surface-fill"
              corners={19.5}
              style={{ backgroundColor: props.dark ? '#202020' : '#fafafa' }}
            >
              <View style={{ height: options.tall ? 320 : 120 }}>
                <TextInput id="surface-field" label="Share link" />
              </View>
            </SmoothCorners>
          </SmoothCorners>
        </View>
      </Dialog>
    </View>
  )
}

async function check(
  ctx: ProbeContext,
  name: string,
  dark: boolean,
  tall: boolean,
  custom: boolean,
) {
  const stroke: NSView = await ctx.waitFor(() => {
    const view = ctx.find('surface-stroke')

    return view?.window && view.frame.size.height === (tall ? 321 : 121) ? view : undefined
  })
  const dialog: NSView = ctx.find('surface-dialog')
  const fill: NSView = ctx.find('surface-fill')
  let scroll = dialog.superview
  while (scroll && !(scroll instanceof NSScrollView)) {
    scroll = scroll.superview
  }
  if (!(scroll instanceof NSScrollView)) {
    throw new Error('Dialog has no AppKit scroll viewport')
  }

  const panel = scroll.superview!.superview!
  const backdrop = panel.superview!
  const clip = scroll.contentView
  const document = scroll.documentView!
  const paintedColor = panel.layer!.backgroundColor
  const size = panel.frame.size
  const alpha = NSColor.colorWithCGColor(backdrop.layer!.backgroundColor!).alphaComponent
  const appearance = dark ? 'NSAppearanceNameDarkAqua' : 'NSAppearanceNameAqua'
  const panelRed = paintedColor
    ? Math.round(NSColor.colorWithCGColor(paintedColor).redComponent * 255)
    : null
  const paint = {
    panelRed,
    radius: panel.layer!.cornerRadius,
    clipped: panel.layer!.masksToBounds,
    backdrop: Math.round(alpha * 100) / 100,
    appearance: panel.effectiveAppearance.bestMatchFromAppearancesWithNames([appearance]),
  }

  ctx.record(name, {
    ...paint,
    width: size.width,
    viewport: clip.bounds.size.height,
    document: document.frame.size.height,
  })
  ctx.assert(name + ' host fill', paint.panelRed, custom ? null : dark ? 10 : 255)
  ctx.assert(name + ' host radius', paint.radius, custom ? 0 : 12)
  ctx.assert(name + ' host clipping', paint.clipped, !custom)
  ctx.assert(name + ' backdrop', paint.backdrop, custom ? 0.32 : 0.35)
  ctx.assert(name + ' appearance', paint.appearance, appearance)
  ctx.assert(name + ' accessibility label', panel.accessibilityLabel, 'Share list')
  ctx.assert(name + ' accessibility group', panel.accessibilityRole, 'AXGroup')
  ctx.assert(name + ' viewport height', clip.bounds.size.height, tall ? 200 : 145)
  ctx.assert(name + ' document height', document.frame.size.height, tall ? 345 : 145)
  ctx.assert(name + ' width', size.width, 286)

  if (custom) {
    ctx.assert(name + ' half-point inset', stroke.bounds.size.width - fill.bounds.size.width, 1)
    ctx.assert(
      name + ' outer squircle mask',
      Boolean(stroke.subviews.firstObject.layer?.mask?.path),
      true,
    )
    ctx.assert(
      name + ' inner squircle mask',
      Boolean(fill.subviews.firstObject.layer?.mask?.path),
      true,
    )
    ctx.assert(name + ' authored shadow path', Boolean(stroke.superview?.layer?.shadowPath), true)
  }

  if (tall) {
    const start = clip.bounds.origin.y
    clip.scrollToPoint({ x: 0, y: 0 })
    scroll.reflectScrolledClipView(clip)
    ctx.assert(name + ' scroll reaches the document end', start - clip.bounds.origin.y, 145)
  }
  ctx.assert(name + ' application stays inactive', NSApplication.sharedApplication.active, false)
}

export async function run(ctx: ProbeContext) {
  const app = NSApplication.sharedApplication
  const previousAppearance = app.appearance
  ctx.onCleanup(() => {
    setThemePreference('system')
    app.appearance = previousAppearance
  })

  for (const dark of [false, true]) {
    const mode = dark ? 'dark' : 'light'
    app.appearance = NSAppearance.appearanceNamed(
      dark ? 'NSAppearanceNameDarkAqua' : 'NSAppearanceNameAqua',
    )
    setThemePreference(mode)
    await ctx.mount(DialogSurface, { dark })
    const opener: NSView = await ctx.waitFor(() => {
      const view = ctx.find('surface-opener')

      return view?.window ? view : undefined
    })
    const window = opener.window!

    for (const tall of [false, true]) {
      const scenario = `${mode} ${tall ? 'scrollable' : 'fitting'}`

      for (const custom of [false, true]) {
        const name = `${scenario} ${custom ? 'custom' : 'default'}`
        ctx.assert(name + ' focus opener', window.makeFirstResponder(opener), true)
        update({ open: true, custom, tall })
        await check(ctx, name, dark, tall, custom)
        const field = ctx.find('surface-field')
        ctx.assert(name + ' focus dialog field', window.makeFirstResponder(field), true)
        update({ open: false })
        await ctx.waitFor(() => !ctx.find('surface-dialog')?.window)
        const responder = window.firstResponder
        ctx.assert(
          name + ' restores focus',
          Boolean(responder?.isEqual(opener) || fieldEditorFor(responder, opener)),
          true,
        )
      }
    }
  }
}

function fieldEditorFor(responder: unknown, field: NSView) {
  const delegate = Reflect.get(Object(responder), 'delegate')
  return delegate?.isEqual?.(field)
}
