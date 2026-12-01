/** @jsxImportSource @octane-xplat/jsx */
import { Canvas, getGPU, type CanvasContextKind, type CanvasReady } from '@octane-xplat/canvas'
import { useState } from 'octane'
import type { ProbeContext } from '../../../tools/probe/context'

let ready: CanvasReady | undefined
let resize: (size: number) => void

export default function DrawingTest(props: { kind?: CanvasContextKind; size: number }) @{
  const [size, setSize] = useState(props.size)
  resize = setSize

  <masonview>
    <Canvas
      id="drawing-canvas"
      width={size}
      height={size}
      context={props.kind}
      onReady={(result) => { ready = result }}
    />
  </masonview>
}

function Empty() @{
  <masonview />
}

export async function run(ctx: ProbeContext) {
  const gpu = getGPU()
  ctx.assert('stable GPU instance', getGPU(), gpu)

  for (const kind of ['2d', 'webgl', 'webgl2', 'webgpu', 'bitmaprenderer'] as const) {
    ready = undefined
    await ctx.mount(DrawingTest, { kind, size: 64 })
    await ctx.waitFor(() => ready)
    if (!ready) throw new Error('Canvas did not report ready')
    const { canvas, context }: CanvasReady = ready
    ctx.assert(kind + ' width', canvas.width, 64)
    const parent = ctx.find('drawing-canvas')

    if (kind === '2d') {
      context.fillStyle = '#ff0000'
      context.fillRect(0, 0, 4, 4)
      ctx.assert('2D red pixel', Array.from(context.getImageData(0, 0, 1, 1).data).join(','), '255,0,0,255')
      await ctx.waitFor(() => parent.subviews.firstObject?.layer?.contents)
      ctx.assert('2D native view attached', Boolean(parent.subviews.firstObject?.window), true)
      resize(80)
      await ctx.waitFor(() => canvas.width === 80)
      ctx.assert('retained 2D context', canvas.getContext(kind), context)
    } else if (kind === 'webgl' || kind === 'webgl2') {
      context.clearColor(0, 1, 0, 1)
      context.clear(context.COLOR_BUFFER_BIT)
      const pixel = new Uint8Array(4)
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel)
      ctx.assert(kind + ' green pixel', pixel.join(','), '0,255,0,255')
    } else if (kind === 'webgpu') {
      const adapter = await gpu.requestAdapter()
      const device = await adapter.requestDevice()
      try {
        context.configure({ device, format: gpu.getPreferredCanvasFormat() })
        const encoder = device.createCommandEncoder()
        encoder.beginRenderPass({
          colorAttachments: [{
            view: context.getCurrentTexture().createView(),
            loadOp: 'clear',
            storeOp: 'store',
            clearValue: { r: 0, g: 0, b: 1, a: 1 },
          }],
        }).end()
        device.queue.submit([encoder.finish()])
        await ctx.waitFor(() => context.hasSurfacePresented)
        ctx.assert('Metal layer attached to AppKit', Boolean(parent.subviews.firstObject?.window), true)
      } finally {
        context.unconfigure()
        device.destroy()
      }
    } else {
      ctx.assert('unavailable bitmap context resolves to null', context, null)
    }

    const peer = parent.subviews.firstObject
    await ctx.mount(Empty, {})
    ctx.assert(kind + ' detached', Boolean(peer?.superview), false)
    ctx.assert(kind + ' context released', canvas.getContext(kind), null)
  }
}
