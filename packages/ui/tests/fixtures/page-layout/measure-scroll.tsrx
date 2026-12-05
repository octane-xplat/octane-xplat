/** @jsxImportSource @octane-xplat/jsx */
import 'octane/signals'
import {
  ScrollableArea,
  Text,
  View,
  useMeasure$,
  type MeasureBounds,
  type ScrollableAreaHandle,
} from '@octane-xplat/ui'

import { useCallback, useEffect, useRef, useState } from 'octane'
import type { ProbeContext } from '../../../../../tools/probe/context'
import { scrollDocument } from './scroll-document-geometry'

const viewportID = 'measure-scroll-viewport'
const viewportHeight = 96
const lineHeight = 19.5

type StreamControls = {
  setLines(lines: number): void
  read(): {
    handle: ScrollableAreaHandle | null
    viewport: MeasureBounds | null
    document: MeasureBounds | null
  }
}

function MeasuredStream({ controls }: { controls: Partial<StreamControls> }) @{
  const [lines, setLines] = useState(0)
  const viewport = useMeasure$()
  const document = useMeasure$()
  const viewportBounds = viewport.bounds$.get()
  const documentBounds = document.bounds$.get()
  const scroll = useRef<ScrollableAreaHandle | null>(null)
  const previousEnd = useRef(0)
  const bindViewport = useCallback(
    (handle: ScrollableAreaHandle | null) => {
      scroll.current = handle
      viewport.ref(handle?.native ?? null)
    },
    [viewport.ref],
  )

  controls.setLines = setLines
  controls.read = () => ({
    handle: scroll.current,
    viewport: viewportBounds,
    document: documentBounds,
  })

  useEffect(() => {
    if (!viewportBounds?.height || !documentBounds?.height) {
      return
    }

    const extent = Math.max(0, documentBounds.height - viewportBounds.height)
    const atEnd = viewportBounds.y - documentBounds.y >= previousEnd.current - 1
    const grew = extent > previousEnd.current

    previousEnd.current = extent
    if (grew && atEnd) {
      scroll.current?.scrollToOffset({ block: extent })
    }
  }, [viewportBounds, documentBounds])

  <ScrollableArea id={viewportID} height={viewportHeight} width={784} ref={bindViewport}>
    <View ref={document.ref} style={{ flexShrink: 0, paddingTop: 20 }}>
      <Text type="inherit" style={{ fontSize: 13, lineHeight }}>
        {Array.from({ length: lines }, (_, index) => `Reasoning line ${index + 1}`).join('\n')}
      </Text>
    </View>
  </ScrollableArea>
}

export async function run(ctx: ProbeContext) {
  const controls: Partial<StreamControls> = {}

  await ctx.mount(MeasuredStream, { controls })

  async function measure(step: string, expectedEnd: number, expectedOffset: number) {
    return ctx.waitFor(
      () => {
        const { handle, viewport, document } = controls.read?.() ?? {}

        if (!handle || viewport?.height !== viewportHeight || !document) {
          return
        }

        const native = scrollDocument(ctx, viewportID)
        const end = native.documentHeight - native.clipHeight
        const offset = native.blockOffset
        const measuredEnd = document.height - viewport.height
        const measuredOffset = viewport.y - document.y

        ctx.record(step, { viewport, document, end, offset })
        if (
          end === expectedEnd &&
          offset === expectedOffset &&
          measuredEnd === end &&
          measuredOffset === offset
        ) {
          return { handle, viewport }
        }
      },
      { timeout: 5000 },
    )
  }

  const setLines = await ctx.waitFor(() => controls.setLines)

  setLines(12)

  const initial = await measure('initial', 158, 158)

  setLines(13)

  const appended = await measure('appended', 177.5, 177.5)

  ctx.assert(
    'growth preserves the viewport bounds snapshot',
    appended.viewport === initial.viewport,
  )

  initial.handle.scrollToOffset({ block: 40 })

  const scrolled = await measure('scrolled', 177.5, 40)

  ctx.assert(
    'scrolling preserves the viewport bounds snapshot',
    scrolled.viewport === initial.viewport,
  )
}
