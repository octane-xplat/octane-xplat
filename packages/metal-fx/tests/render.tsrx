/** @jsxImportSource @octane-xplat/jsx */
import { MetalFx } from '@octane-xplat/metal-fx'
import { Button, VStack } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../tools/probe/context'

export default function RingFixture(props: { width?: number; paused?: boolean }) @{
  <VStack gap={8}>
    <MetalFx
      id="gold-ring"
      preset="gold"
      theme="dark"
      paused={props.paused}
      style={{ width: props.width ?? 140 }}
    >
      <Button id="ring-test-button" label="Upgrade" />
    </MetalFx>
    <MetalFx id="silver-ring" preset="silver" theme="dark" paused style={{ width: 140 }}>
      <Button label="Details" />
    </MetalFx>
  </VStack>
}

export async function run(ctx: ProbeContext) {
  await ctx.mount(RingFixture, { width: 140, paused: true })
  await ctx.waitFor(() => ctx.find('ring-test-button'))
  ctx.assert('child remains mounted', Boolean(ctx.find('ring-test-button')), true)
  await ctx.waitFor(() => Math.abs((ctx.inspect('gold-ring').frame?.width ?? 0) - 140) < 1)
  if (ctx.target === 'macos') {
    // The OpenGL peer is attached inside the Canvas host. The host opacity
    // becomes one after MetalFx submits a frame.
    const overlay = () => ctx.find('gold-ring')?.subviews.lastObject

    await ctx.waitFor(
      () => overlay()?.subviews.firstObject?.openGLContext && overlay()?.alphaValue === 1,
    )

    ctx.assert(
      'AppKit ring submitted a WebGL frame',
      Boolean(overlay().subviews.firstObject.openGLContext),
      true,
    )

    const layer = overlay()
    const { origin, size } = layer.frame
    const hit = layer.hitTest({ x: origin.x + size.width / 2, y: origin.y + size.height / 2 })

    ctx.assert('AppKit decorative canvas is excluded from hit-testing', hit == null, true)
  } else if (ctx.target === 'ios' || ctx.target === 'android') {
    const canvas = await ctx.waitFor(() => {
      const frame = ctx.find('gold-ring')
      const candidate = frame?.getChildAt(frame.getChildrenCount() - 1)

      return candidate?.getContext && candidate.opacity === 1 ? candidate : null
    })

    const gl = canvas.getContext('webgl')
    const center = new Uint8Array(4)
    const edge = new Uint8Array(4)
    const x = Math.floor(gl.drawingBufferWidth / 2)

    gl.readPixels(
      x,
      Math.floor(gl.drawingBufferHeight / 2),
      1,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      center,
    )

    gl.readPixels(x, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, edge)
    // The native back buffer can be clear after presentation. The scene
    // already owns the current program, uniforms, and viewport.
    if (edge[3] === 0) {
      const previousError = gl.getError()

      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.readPixels(x, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, edge)
      ctx.record('mobileWebGLReadback', {
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
        alpha: edge[3],
        previousError,
        drawError: gl.getError(),
        context: gl.getContextAttributes(),
      })
    }

    ctx.assert('mobile ring submitted a border pixel', edge[3] > 0, true)
    ctx.assert('mobile ring keeps the center transparent', center[3], 0)
    ctx.assert('mobile canvas disables native interaction', canvas.isUserInteractionEnabled, false)
  }

  await ctx.mount(RingFixture, { width: 180, paused: true })
  await ctx.waitFor(() => Math.abs((ctx.inspect('gold-ring').frame?.width ?? 0) - 180) < 1)
}
