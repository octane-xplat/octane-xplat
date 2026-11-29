/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import { HStack, ScrollableArea, View, VStack, type ScrollableAreaHandle } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../tools/probe/context'
import './scroll-flex.macos.css'

const rows = Array.from({ length: 36 }, (_, index) => index)
const cases = [
  { id: 'flex-insert', flex: true, populated: false },
  { id: 'fixed-insert', flex: false, populated: false },
  { id: 'flex-populated', flex: true, populated: true },
] as const

const viewports = new Map<string, ScrollableAreaHandle>()
let insertRows: () => void

export default function Fixture() @{
  const [inserted, setInserted] = useState(false)

  insertRows = () => setInserted(true)

  <HStack>
    @for (const { id, flex, populated } of cases; key id) {
      <VStack id={id + '-column'} style={{ width: 180, height: 280, flexShrink: 0 }}>
        <View id={id + '-header'} style={{ height: 40, flexShrink: 0 }} />
        <ScrollableArea
          id={id}
          width="100%"
          height={flex ? undefined : 240}
          flexGrow={flex ? 1 : 0}
          flexShrink={flex ? 1 : 0}
          className={flex ? 'scroll-flex' : undefined}
          ref={(viewport) => {
            if (viewport) {
              viewports.set(id, viewport)
            } else {
              viewports.delete(id)
            }
          }}
        >
          <View>
            @if (populated || inserted) {
              @for (const row of rows; key row) {
                <View id={id + '-row-' + row} style={{ height: 40, flexShrink: 0 }} />
              }
            }
          </View>
        </ScrollableArea>
      </VStack>
    }
  </HStack>
}

function offset(ctx: ProbeContext, id: string) {
  const scroll = ctx.find(id)
  const { clip, document } = geometry(ctx, id)

  return document - clip - Number(scroll.contentView.bounds.origin.y)
}

function geometry(ctx: ProbeContext, id: string) {
  const scroll = ctx.find(id)

  return {
    frame: Number(scroll.frame.size.height),
    clip: Number(scroll.contentView.bounds.size.height),
    document: Number(scroll.documentView.frame.size.height),
  }
}

export async function run(ctx: ProbeContext) {
  await ctx.waitFor(() =>
    cases.every(
      ({ id }) => ctx.find(id)?.window && ctx.inspect(id + '-header').frame?.height === 40,
    ),
  )

  const before = cases.map(({ id }) => ({
    id,
    native: ctx.find(id),
    ...geometry(ctx, id),
  }))

  for (const { id, frame, clip, document } of before) {
    ctx.record(id + ' before insertion', { frame, clip, document })
  }

  insertRows()
  await ctx.waitFor(() => cases.every(({ id }) => geometry(ctx, id).document === 1440))

  for (const { id, native, frame, clip, document } of before) {
    const viewport = viewports.get(id)

    if (!viewport) {
      throw new Error('Missing scroll handle for ' + id)
    }

    viewport.scrollToOffset({ block: 0 })

    const top = offset(ctx, id)

    viewport.scrollToOffset({ block: 10000 })

    const end = offset(ctx, id)
    const after = geometry(ctx, id)

    ctx.record(id + ' after insertion', { ...after, top, end })

    ctx.assert(id + ' preserves its native viewport', ctx.find(id) === native, true)
    ctx.assert(id + ' frame before insertion', frame, 240)
    ctx.assert(id + ' clip before insertion', clip, 240)
    if (id === 'flex-populated') {
      ctx.assert(id + ' document before insertion', document, 1440)
    } else {
      ctx.assert(id + ' initially fits in the clip', document <= clip, true)
    }

    ctx.assert(id + ' frame after insertion', after.frame, 240)
    ctx.assert(id + ' clip after insertion', after.clip, 240)
    ctx.assert(id + ' document after insertion', after.document, 1440)
    ctx.assert(id + ' scrolls to top', top, 0)
    ctx.assert(id + ' scrolls through full extent', end, 1200)
  }
}
