/** @jsxImportSource @octane-xplat/jsx */
import { ScrollableArea, Text, View, type ScrollableAreaHandle } from '@octane-xplat/ui'
import type { ProbeContext } from '../../tools/probe/context'

let handle: ScrollableAreaHandle | null = null
const bind = (value: ScrollableAreaHandle | null) => {
  handle = value
}

export default function Case() {
  return (
    <View style={{ width: 230, height: 200 }}>
      <ScrollableArea axis="both" label="Two-axis viewport" width={200} height={120} ref={bind}>
        <View style={{ width: 500, height: 640 }}>
          <Text>Wide content</Text>
        </View>
      </ScrollableArea>
    </View>
  )
}

export async function run(ctx: ProbeContext) {
  try {
    await ctx.waitFor(
      () => {
        const value = handle?.getScrollMetrics()
        return (
          value?.inline &&
          value.block &&
          value.inline.contentExtent > value.inline.viewportExtent &&
          value.block.contentExtent > value.block.viewportExtent
        )
      },
      { timeout: 5000 },
    )
  } finally {
    ctx.record('initial', handle?.getScrollMetrics() ?? null)
  }
  handle?.scrollToOffset({ inline: 75, block: 180 })
  try {
    await ctx.waitFor(
      () => {
        const value = handle?.getScrollMetrics()
        return (
          Math.abs((value?.inline?.offset ?? 0) - 75) < 1 &&
          Math.abs((value?.block?.offset ?? 0) - 180) < 1
        )
      },
      { timeout: 5000 },
    )
  } finally {
    ctx.record('afterSeek', handle?.getScrollMetrics() ?? null)
  }
}
