/** @jsxImportSource @octane-xplat/jsx */
import { ScrollableArea, View, type ScrollableAreaHandle } from '@octane-xplat/ui'
import { useState } from 'octane'
import type { ProbeContext } from '../../../../../tools/probe/context'
import { scrollDocument } from './scroll-document-geometry'

const viewportID = 'document-viewport'
const childID = 'document-child'

let scroll: ScrollableAreaHandle | null
let resize: (extent: number) => void

function capture(handle: ScrollableAreaHandle | null) {
  scroll = handle
}

type DocumentProps = {
  axis: 'block' | 'inline'
  childExtent: number
}

export default function ScrollDocument({
  axis = 'block',
  childExtent = 30,
}: Partial<DocumentProps>) @{
  const horizontal = axis === 'inline'
  const [extent, setExtent] = useState(horizontal ? 240 : 130)

  resize = setExtent

  <View>
    <ScrollableArea
      id={viewportID}
      ref={capture}
      axis={axis}
      width={horizontal ? extent : 240}
      height={horizontal ? 130 : extent}
    >
      <View
        id={childID}
        style={{ width: horizontal ? childExtent : 80, height: horizontal ? 30 : childExtent }}
      />
    </ScrollableArea>
  </View>
}

function geometry(ctx: ProbeContext) {
  const viewportInspection = ctx.inspect(viewportID)
  const childInspection = ctx.inspect(childID)
  const viewport = viewportInspection.rootFrame ?? viewportInspection.frame!
  const child = childInspection.rootFrame ?? childInspection.frame!

  return {
    ...scrollDocument(ctx, viewportID),
    childWidth: child.width,
    childHeight: child.height,
    childX: child.x - viewport.x,
    childY: child.y - viewport.y,
  }
}

export async function run(ctx: ProbeContext) {
  for (const axis of ['block', 'inline'] as const) {
    const horizontal = axis === 'inline'
    const viewportExtent = horizontal ? 240 : 130
    const shortExtent = horizontal ? 80 : 30

    for (const childExtent of [shortExtent, viewportExtent, viewportExtent + 100]) {
      await ctx.mount(ScrollDocument, { axis, childExtent })

      const handle = await ctx.waitFor(
        () => {
          if (!scroll || !ctx.find(childID)) {
            return
          }

          const { frame } = ctx.inspect(childID)

          return frame && frame.width > 0 && frame.height > 0 ? scroll : undefined
        },
        { timeout: 5000 },
      )

      const label = `${axis} child ${childExtent}`
      const initial = geometry(ctx)
      const range = Math.max(0, childExtent - viewportExtent)

      ctx.record(label, initial)
      ctx.assert(`${label} clip width`, initial.clipWidth, 240)
      ctx.assert(`${label} clip height`, initial.clipHeight, 130)
      ctx.assert(`${label} child width`, initial.childWidth, horizontal ? childExtent : 80)
      ctx.assert(`${label} child height`, initial.childHeight, horizontal ? 30 : childExtent)
      // AppKit can mount an overflowing document at its end. Compare the
      // initial placement in document coordinates, then exercise scrolling.
      ctx.assert(`${label} child starts at left`, initial.childX + initial.inlineOffset, 0)
      ctx.assert(`${label} child starts at top`, initial.childY + initial.blockOffset, 0)
      ctx.assert(`${label} document width`, initial.documentWidth, 240 + (horizontal ? range : 0))
      ctx.assert(`${label} document height`, initial.documentHeight, 130 + (horizontal ? 0 : range))

      for (const requested of [40, 150, 0]) {
        handle.scrollToOffset({ [axis]: requested })

        const scrolled = geometry(ctx)
        const expected = Math.min(requested, range)

        ctx.record(`${label} offset ${requested}`, scrolled)
        ctx.assert(
          `${label} scrolls to ${expected}`,
          scrolled[horizontal ? 'inlineOffset' : 'blockOffset'],
          expected,
        )

        ctx.assert(
          `${label} moves child to ${-expected}`,
          scrolled[horizontal ? 'childX' : 'childY'] + expected,
          0,
        )
      }

      if (childExtent === shortExtent) {
        const viewport = ctx.find(viewportID)

        for (const resized of [viewportExtent + 40, viewportExtent - 20]) {
          resize(resized)

          const updated = await ctx.waitFor(
            () => {
              const next = geometry(ctx)

              return next[horizontal ? 'clipWidth' : 'clipHeight'] === resized ? next : undefined
            },
            { timeout: 5000 },
          )

          ctx.record(`${label} resized viewport ${resized}`, updated)
          ctx.assert(`${label} retains its viewport`, ctx.find(viewportID) === viewport)
          ctx.assert(
            `${label} resized document extent`,
            updated[horizontal ? 'documentWidth' : 'documentHeight'],
            resized,
          )

          ctx.assert(`${label} remains at left after resize`, updated.childX, 0)
          ctx.assert(`${label} remains at top after resize`, updated.childY, 0)
        }
      }
    }
  }
}
