/** @jsxImportSource @octane-xplat/jsx */
import { Canvas, getGPU, type CanvasReady } from '@octane-xplat/canvas'
import { runGtkApp } from '@octane-xplat/linux-gtk/host'

const kinds = ['2d', 'webgl', 'webgl2', 'webgpu'] as const
const mounted = new Map<(typeof kinds)[number], CanvasReady>()

function App({ size }: { size: number }) @{
  <masonview style={{ flexDirection: 'column' }}>
    @for (const kind of kinds; key kind) {
      <Canvas
        id={kind}
        context={kind}
        width={size}
        height={size}
        onReady={(ready) => mounted.set(kind, ready)}
      />
    }
  </masonview>
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

async function checkDrawing(kind: (typeof kinds)[number], context: CanvasReady['context']) {
  assert(context, `${kind} did not supply a drawing context`)
  if (kind === '2d') {
    context.fillStyle = '#ff0000'
    context.fillRect(0, 0, 4, 4)
    const pixel = Array.from(context.getImageData(0, 0, 1, 1).data).join(',')
    assert(pixel === '255,0,0,255', `Expected an opaque red 2D pixel, received ${pixel}`)
  } else if (kind === 'webgl' || kind === 'webgl2') {
    context.clearColor(0, 1, 0, 1)
    context.clear(context.COLOR_BUFFER_BIT)
    const pixel = new Uint8Array(4)
    context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel)
    assert(pixel.join(',') === '0,255,0,255', `Expected an opaque green ${kind} pixel`)
  } else {
    const gpu = getGPU()
    const adapter = await gpu?.requestAdapter()
    assert(adapter, 'Expected a WebGPU adapter')
    const device = await adapter.requestDevice()
    try {
      context.configure({ device, format: gpu.getPreferredCanvasFormat() })
      const encoder = device.createCommandEncoder()
      encoder.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: [0, 0, 1, 1],
        }],
      }).end()
      device.queue.submit([encoder.finish()])
      await device.queue.onSubmittedWorkDone()
    } finally {
      context.unconfigure()
      device.destroy()
    }
  }
}

async function waitForLayout(ready: () => boolean) {
  for (let frame = 0; frame < 100; frame++) {
    if (ready()) return
    await new Promise<void>((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('Canvas layout did not settle')
}

let failure: unknown
let verified = false
const exit = runGtkApp(
  { applicationId: 'org.octanexplat.RuntimeConsumer', title: 'GTK Runtime Consumer' },
  ({ app, root, container }) => {
    const verify = async () => {
      root.render(App, { size: 64 })
      const widgets = () => kinds.map((kind) =>
        [...container.nodes.values()].find((node) => node.props.id === kind)?.view)
      await waitForLayout(() => mounted.size === kinds.length && widgets().every((widget) =>
        widget?.get_root() && widget.get_width() === 64 && widget.get_height() === 64))
      const peers = widgets()
      for (const kind of kinds) {
        await checkDrawing(kind, mounted.get(kind)?.context)
      }
      root.render(App, { size: 96 })
      await waitForLayout(() => peers.every((widget) =>
        widget?.get_width() === 96 && widget.get_height() === 96))
      root.unmount()
      assert(peers.every((widget) => !widget?.get_parent()), 'A Canvas widget remained attached')
      verified = true
    }

    const timeout = setTimeout(() => {
      failure = new Error('The GTK Canvas runtime check timed out')
      app.quit()
    }, 10000)
    void verify().catch((error) => {
      failure = error
    }).finally(() => {
      clearTimeout(timeout)
      app.quit()
    })
  },
)
if (failure) throw failure
assert(exit === 0 && verified, `GTK Canvas fixture did not complete (exit ${exit})`)
console.log('GTK_PACKAGED_CANVAS ' + JSON.stringify({ checks: 6, osInput: false }))
