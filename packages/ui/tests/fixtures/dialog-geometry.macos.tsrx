/** @jsxImportSource @octane-xplat/jsx */
import { NSScrollView, type NSView } from '@octane-xplat/platform/macos'
import { Dialog, Heading, Text, View } from '@octane-xplat/ui'
import { useState } from 'octane'
import type { ProbeContext } from '../../../../tools/probe/context'
import AnchoredDialogGeometry, {
  run as verifyAnchoredDialogGeometry,
} from './dialog-geometry-anchored.macos.tsrx'
import { run as verifyDialogSurface } from './dialog-surface.macos.tsrx'

const windowWidth = 1100
const windowHeight = 760
const dialogWidth = 480
let setExtraHeight: (height: number) => void
let setDialogWidth: (width: number) => void

function Body(props: { short?: boolean }) {
  const [extraHeight, resize] = useState(0)

  setExtraHeight = resize
  if (props.short) {
    return <View id="probe-body" style={{ height: 44 }} />
  }

  return (
    <View id="probe-body" style={{ display: 'flex', flexDirection: 'column', padding: 22 }}>
      <Heading level={2}>Change link</Heading>
      <View>
        <View>
          <Text>
            This removes every link on the list, including links you’ve replaced. The items and
            their text will stay.
          </Text>
        </View>
      </View>
      @if (extraHeight > 0) {
        <View style={{ height: extraHeight }} />
      }
    </View>
  )
}

export default function DialogGeometry(props: { short?: boolean; cap?: number }) {
  const [width, resize] = useState(dialogWidth)

  setDialogWidth = resize
  return (
    <Dialog id="probe-panel" isOpen {width} maxHeight={props.cap} padding={0}>
      <Body short={props.short} />
    </Dialog>
  )
}

function viewportFor(body: NSView): NSScrollView {
  for (let view = body.superview; view; view = view.superview) {
    if (view instanceof NSScrollView) {
      return view
    }
  }

  throw new Error('Dialog body has no AppKit scroll viewport')
}

export async function run(ctx: ProbeContext) {
  async function verify(
    checkpoint: string,
    cap: number,
    minimumBodyHeight: number,
    width = dialogWidth,
    fractional = false,
  ) {
    const body: NSView = await ctx.waitFor(() => {
      const view = ctx.find('probe-body')

      return view?.frame.size.height >= minimumBodyHeight ? view : undefined
    })

    const viewport = viewportFor(body)
    const panel = viewport.superview!.superview!
    const host = body.window!.contentView!
    const clip = viewport.contentView
    const document = viewport.documentView!
    const bodyFrame = ctx.inspect('probe-body').rootFrame!

    function frame(view: NSView) {
      const { origin, size } = view.convertRectToView(view.bounds, host)

      return {
        x: origin.x,
        y: host.flipped ? origin.y : windowHeight - origin.y - size.height,
        width: size.width,
        height: size.height,
      }
    }

    const panelFrame = frame(panel)
    const clipFrame = frame(clip)
    const documentFrame = frame(document)
    const expectedHeight = Math.min(cap, Math.max(80, bodyFrame.height))
    const tolerance = fractional ? 1 / body.window!.backingScaleFactor : 0

    function near(check: string, actual: number, expected: number) {
      ctx.assert(`${checkpoint}: ${check}`, Math.abs(actual - expected) <= tolerance, true)
    }

    ctx.record(checkpoint, {
      body: bodyFrame,
      panel: panelFrame,
      clip: clipFrame,
      document: documentFrame,
    })

    ctx.assert(`${checkpoint}: panel width`, panelFrame.width, width)
    ctx.assert(
      `${checkpoint}: panel centered horizontally`,
      panelFrame.x,
      (windowWidth - width) / 2,
    )

    ctx.assert(
      `${checkpoint}: panel centered vertically`,
      panelFrame.y,
      (windowHeight - panelFrame.height) / 2,
    )

    near('panel fits the laid-out body up to maxHeight', panelFrame.height, expectedHeight)
    ctx.assert(`${checkpoint}: clip fills the panel`, clipFrame.height, panelFrame.height)
    ctx.assert(`${checkpoint}: clip width`, clipFrame.width, width)
    ctx.assert(`${checkpoint}: document width`, documentFrame.width, width)
    ctx.assert(`${checkpoint}: auto-width body fills the document`, bodyFrame.width, width)
    near(
      'document retains the body',
      documentFrame.height,
      Math.max(panelFrame.height, bodyFrame.height),
    )

    ctx.assert(`${checkpoint}: clip starts at the document top`, clipFrame.y, documentFrame.y)
    near('body starts at the document top', bodyFrame.y, documentFrame.y)
    return bodyFrame.height
  }

  const initialHeight = await verify('link copy at startup', 570, 94)

  setDialogWidth(260)
  await ctx.waitFor(() => {
    const body = ctx.find('probe-body')

    return body?.window && viewportFor(body).frame.size.width === 260
  })

  const wrappedHeight = await verify('link copy after width change', 570, 94, 260)

  ctx.assert(
    'narrower panel wraps the same copy onto more lines',
    wrappedHeight > initialHeight,
    true,
  )

  await ctx.mount(DialogGeometry, { cap: 180 })
  await verify('initial content below cap', 180, 94)
  setExtraHeight(20.25)
  await verify('fractional content height below cap', 180, initialHeight + 20, dialogWidth, true)
  setExtraHeight(240)
  await verify('child-only growth above cap', 180, 320)
  setExtraHeight(0)
  await ctx.waitFor(() => ctx.find('probe-body')?.frame.size.height < 180)
  await verify('child-only shrink below cap', 180, 94)

  await ctx.mount(DialogGeometry, { short: true })
  await verify('short body retains minimum viewport', 570, 44)

  await ctx.mount(AnchoredDialogGeometry, {})
  await verifyAnchoredDialogGeometry(ctx)
  await verifyDialogSurface(ctx)
}
