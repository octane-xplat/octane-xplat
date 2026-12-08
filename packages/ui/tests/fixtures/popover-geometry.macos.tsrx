/** @jsxImportSource @octane-xplat/jsx */
import {
  NSAppearance,
  NSApplication,
  NSMakeSize,
  type NSScrollView,
  type NSWindow,
} from '@octane-xplat/platform/macos'
import { Popover, ScrollableArea, Text, View, setThemePreference } from '@octane-xplat/ui'
import { useRef, useState } from 'octane'
import type { ProbeContext } from '../../../../tools/probe/context'

type WindowSize = 'wide' | 'narrow'
type Content = 'short' | 'long'
type Appearance = 'light' | 'dark'

const sizes = {
  narrow: { width: 390, height: 480, cap: 312 },
  wide: { width: 1100, height: 760, cap: 720 },
}

const footerHeight = 36.5
let setOpen: (open: boolean) => void
let setSize: (size: WindowSize) => void
let setContent: (content: Content) => void

function ScrollDocument() @{
  const [content, update] = useState<Content>('short')

  setContent = update
  <>
    <View id="probe-rows" style={{ height: content === 'long' ? 740 : 178.5 }} />
    <View
      id="probe-notice"
      style={{
        display: 'flex',
        flexDirection: 'column',
        padding: '8px 0',
        fontSize: 12,
        lineHeight: '18px',
      }}
    >
      <Text type="inherit">Some charges are pending. Some charges may be unavailable.</Text>
    </View>
  </>
}

export default function PopoverGeometry() @{
  const [open, updateOpen] = useState(false)
  const [size, updateSize] = useState<WindowSize>('narrow')
  const anchor = useRef<object | null>(null)

  setOpen = updateOpen
  setSize = updateSize

  <View style={{ width: '100%', height: '100%', padding: 20 }}>
    <View id="probe-anchor" ref={anchor} style={{ width: 273, height: 132 }} />
    <Popover
      {anchor}
      {open}
      placement={size === 'wide' ? 'right' : 'bottom'}
      style={{ display: 'flex', flexDirection: 'column', width: 280, padding: '0 12px' }}
    >
      <View
        id="probe-panel"
        flexShrink={1}
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          maxHeight: sizes[size].cap,
        }}
      >
        <ScrollableArea id="probe-scroll" flexShrink={1}>
          <ScrollDocument />
        </ScrollableArea>
        <View id="probe-footer" style={{ height: footerHeight }} flexShrink={0} />
      </View>
    </Popover>
  </View>
}

export async function run(ctx: ProbeContext) {
  const window: NSWindow = await ctx.waitFor(() => ctx.find('probe-anchor')?.window)
  const app = NSApplication.sharedApplication

  function resize(size: WindowSize) {
    const { width, height } = sizes[size]

    window.setContentSize(NSMakeSize(width, height))
    setSize(size)
  }

  function setAppearance(appearance: Appearance) {
    const native = NSAppearance.appearanceNamed(
      appearance === 'dark' ? 'NSAppearanceNameDarkAqua' : 'NSAppearanceNameAqua',
    )

    app.appearance = native
    window.appearance = native
    setThemePreference(appearance)
  }

  async function verify(name: string, size: WindowSize, content: Content) {
    const scroll: NSScrollView = await ctx.waitFor(() => {
      const scroll = ctx.find('probe-scroll')
      const rows = ctx.find('probe-rows')
      const notice = ctx.find('probe-notice')

      if (
        scroll?.window &&
        rows?.frame.size.height === (content === 'long' ? 740 : 178.5) &&
        notice?.frame.size.height > 0
      )
        return scroll
    })
    // Let the portal's layout and the layer's coalesced remeasurement settle.
    await new Promise<void>((resolve) => setTimeout(resolve, 100))

    const clip = scroll.contentView.bounds.size.height
    const document = scroll.documentView!.frame.size.height
    const notice = ctx.find('probe-notice').frame.size.height
    const footer = ctx.find('probe-footer').frame.size.height
    const panel = ctx.find('probe-panel').frame.size.height
    const range = document - clip

    ctx.record(name, { clip, document, panel, notice, range })
    ctx.assert(`${name}: wrapping notice height`, notice, 44)
    ctx.assert(`${name}: footer height`, footer, footerHeight)
    ctx.assert(`${name}: document height`, document, content === 'long' ? 784 : 222.5)
    ctx.assert(`${name}: panel height`, panel, content === 'long' ? sizes[size].cap : 259)
    ctx.assert(`${name}: viewport and footer fill panel`, clip + footer, panel)
    ctx.assert(
      `${name}: scroll range`,
      range,
      content === 'long' ? 784 - (sizes[size].cap - footerHeight) : 0,
    )
  }

  ctx.assert('background application remains inactive', app.active, false)

  setAppearance('dark')
  setOpen(true)
  await verify('cold dark narrow', 'narrow', 'short')

  setOpen(false)
  await ctx.waitFor(() => !ctx.find('probe-scroll'))
  setAppearance('light')
  setOpen(true)
  await verify('light narrow remount', 'narrow', 'short')

  resize('wide')
  await verify('resize alone', 'wide', 'short')
  setContent('long')
  await verify('wide child-only growth', 'wide', 'long')

  setAppearance('dark')
  await verify('appearance alone', 'wide', 'long')
  setOpen(false)
  await ctx.waitFor(() => !ctx.find('probe-scroll'))
  resize('narrow')
  setOpen(true)
  await verify('appearance then resize and remount', 'narrow', 'short')

  setContent('long')
  await verify('narrow child-only growth', 'narrow', 'long')
  setAppearance('light')
  await verify('resize then appearance', 'narrow', 'long')
  setContent('short')
  await verify('narrow child-only shrink', 'narrow', 'short')
}
