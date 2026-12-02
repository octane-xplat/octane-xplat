/** @jsxImportSource @octane-xplat/jsx */
import { Canvas2D, type Canvas2DSurface } from '@octane-xplat/canvas'
import { ThinkingOrb } from '@octane-xplat/thinking-orbs'
import { View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../tools/probe/context'

let surface: Canvas2DSurface | null = null
let attachments = 0
let detachments = 0

function receiveSurface(value: Canvas2DSurface | null) {
  surface = value
  if (value) {
    attachments++
  } else {
    detachments++
  }
}

function Drawing(props: { show?: boolean }) @{
  <View id="drawing-probe">
    @if (props.show !== false) {
      <View>
        <Canvas2D id="drawing-surface" width={64} height={64} onReady={receiveSurface} />
        <ThinkingOrb id="connecting" state="connecting" paused />
        <ThinkingOrb id="composing" state="composing" />
      </View>
    }
  </View>
}

export async function run(ctx: ProbeContext) {
  await ctx.mount(Drawing, { show: true })

  const ready = await ctx.waitFor(() => surface)

  ready.present([
    { kind: 'line', x1: 4, y1: 4, x2: 60, y2: 60, width: 2, color: [0, 0, 1, 0.5] },
    { kind: 'circle', x: 32, y: 32, radius: 10, color: [1, 0, 0, 0.75] },
  ])

  await ctx.waitFor(() => ctx.inspect('connecting').frame?.width === 64)
  ctx.assert('surface mounted once', attachments, 1)
  ctx.assert('composing orb has a host', Boolean(ctx.find('composing')), true)
  await new Promise((resolve) => setTimeout(resolve, 100))
  ready.present([])
  await new Promise((resolve) => setTimeout(resolve, 32))
  await ctx.mount(Drawing, { show: false })
  await ctx.waitFor(() => detachments === 1)
  ready.present([])
  ctx.assert('surface released on removal', surface, null)
}
