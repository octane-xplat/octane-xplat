/** @jsxImportSource @octane-xplat/jsx */
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'
import { NSScrollView, type NSView } from '@octane-xplat/platform/macos'
import { Dialog, Text, View } from '@octane-xplat/ui'
import { useState } from 'octane'
import type { ProbeContext } from '../../../../tools/probe/context'

const contentSize = { width: 1100, height: 760 }
let resizeBody: (height: number) => void

// Body state belongs to the portal child. Its updates do not rerender Dialog.
function Body(props: { height: number }) {
  const [height, setHeight] = useState(props.height)

  resizeBody = setHeight

  return (
    <View id="fixed-content" style={{ width: 320, height }}>
      <Text id="first-label">Top of dialog content</Text>
    </View>
  )
}

export default function DialogGeometry(props: { height?: number; cap?: number | string }) {
  return (
    <Dialog
      isOpen
      position={{ top: 0, end: 0 }}
      width={440}
      maxHeight={props.cap ?? 760}
      padding={0}
    >
      <Body height={props.height ?? 200} />
    </Dialog>
  )
}

function containingScrollView(body: NSView): NSScrollView {
  for (let view = body.superview; view; view = view.superview) {
    if (view instanceof NSScrollView) {
      return view
    }
  }

  throw new Error('Dialog body has no AppKit scroll viewport')
}

export async function run(ctx: ProbeContext) {
  async function verify(checkpoint: string, height: number, viewportHeight: number, offset = 0) {
    const body: NSView = await ctx.waitFor(() => {
      const view = ctx.find('fixed-content')

      return view?.frame.size.height === height ? view : undefined
    })

    const viewport = containingScrollView(body)
    const content = body.window?.contentView
    const snapshot = await measureLayout(createLayoutSurface(content), {
      scenario: 'appkit-dialog',
      checkpoint,
      fixture: 'appkit-dialog-geometry',
      source: { revision: 'local-probe-worktree', build: ctx.runId },
      contentSize,
      targets: { body: 'fixed-content', label: 'first-label' },
      facets: ['frame'],
    })

    const clip = viewport.contentView.bounds
    const documentHeight = viewport.documentView?.frame.size.height
    const top = offset === 0 ? 0 : -offset
    const geometry = {
      body: snapshot.nodes.body?.reading.frame,
      labelY: snapshot.nodes.label?.reading.frame?.y,
      viewportHeight: clip.size.height,
      documentHeight,
      offset:
        documentHeight === undefined
          ? undefined
          : documentHeight - clip.size.height - clip.origin.y,
    }

    ctx.record(checkpoint, geometry)
    ctx.assert(`${checkpoint}: all selectors resolve`, snapshot.issues.length, 0)
    ctx.assert(`${checkpoint}: body x`, geometry.body?.x, 660)
    ctx.assert(`${checkpoint}: body y`, geometry.body?.y, top)
    ctx.assert(`${checkpoint}: body width`, geometry.body?.width, 320)
    ctx.assert(`${checkpoint}: body height`, geometry.body?.height, height)
    ctx.assert(`${checkpoint}: first label follows the document top`, geometry.labelY, top)
    ctx.assert(
      `${checkpoint}: viewport hugs or caps height`,
      geometry.viewportHeight,
      viewportHeight,
    )

    ctx.assert(
      `${checkpoint}: document keeps the full body`,
      geometry.documentHeight,
      Math.max(height, viewportHeight),
    )

    ctx.assert(`${checkpoint}: top-relative scroll position`, geometry.offset, offset)
    return viewport
  }

  await verify('short content on first open', 200, 200)

  resizeBody(1000)

  const viewport = await verify('child grows past the window cap', 1000, 760)
  const clip = viewport.contentView

  clip.scrollToPoint({ x: 0, y: 140 })
  viewport.reflectScrolledClipView(clip)
  await verify('scrolling tall content', 1000, 760, 100)

  resizeBody(1200)
  await verify('child grows while scrolled', 1200, 760, 100)
  resizeBody(800)
  await verify('child shrinks and clamps the offset', 800, 760, 40)
  resizeBody(120)
  await verify('child shrinks below the cap', 120, 120)

  await ctx.mount(DialogGeometry, { height: 900, cap: '50%' })
  await verify('tall content on first open with a percentage cap', 900, 380)
}
