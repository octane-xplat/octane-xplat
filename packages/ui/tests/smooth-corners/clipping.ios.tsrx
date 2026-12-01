/** @jsxImportSource @octane-xplat/jsx */
import { SmoothCorners } from '../../src/components/layout/smooth-corners/SmoothCorners.mobile.tsrx'
import { useCornerHost } from '../../src/components/layout/smooth-corners/host.mobile.tsrx'
import type { ProbeContext } from '../../../../tools/probe/context'

interface ProbeView {
  parent: ProbeView
  style: { overflow: string; width: string | number; borderWidth: number }
  ios: { layer: { mask: unknown; shadowPath: unknown; shadowRadius: number }; setNeedsLayout(): void; layoutIfNeeded(): void }
  getChildAt(index: number): ProbeView
  getActualSize(): { width: number; height: number }
  requestLayout(): void
}

declare function CGPathGetBoundingBox(path: unknown): { size: { width: number; height: number } }

export default function ClippingProbe() @{
  const primitiveRef = useCornerHost(24)

  return (
    <masonview>
      <SmoothCorners id="smooth-owner" corners={{ radius: 24, curve: 'squircle', smoothing: 0.6 }}
        border={{ width: 2, color: '#0000ff' }} shadow={{ blur: 8, spread: 5 }}
        style={{ width: 200, height: 120, backgroundColor: '#dbeafe' }}>
        <label text="Mason-owned clipping" />
      </SmoothCorners>
      <masonview id="smooth-primitive" ref={primitiveRef} className="vx-corner-host"
        style={{ width: 200, height: 120, backgroundColor: '#dbeafe' }}>
        <label text="Primitive with authored overflow" />
      </masonview>
    </masonview>
  )
}

function layout(view: ProbeView): void {
  view.requestLayout()
  view.ios.setNeedsLayout()
  view.ios.layoutIfNeeded()
}

export async function run(ctx: ProbeContext) {
  const content: ProbeView = await ctx.waitFor(() => ctx.find('smooth-owner'))
  await ctx.waitFor(() => content.getActualSize().width === 200)
  const shadowLayer = content.parent.ios.layer
  await ctx.waitFor(() => Boolean(shadowLayer.shadowPath))
  const shadowSize = CGPathGetBoundingBox(shadowLayer.shadowPath).size
  ctx.assert('iOS shadow spread widens the Mason path', Math.abs(shadowSize.width - 210) < 1e-6, true)
  ctx.assert('iOS shadow spread lengthens the Mason path', Math.abs(shadowSize.height - 130) < 1e-6, true)
  ctx.assert('iOS shadow keeps the authored blur radius', shadowLayer.shadowRadius, 8)
  const surface = content.getChildAt(0)
  ctx.assert('visible content is unmasked', Boolean(content.ios.layer.mask), false)
  ctx.assert('surface border belongs to Mason style', surface.style.borderWidth, 2)
  surface.style.width = 220
  layout(surface)
  await ctx.waitFor(() => surface.getActualSize().width === 220)
  surface.style.width = '100%'
  layout(surface)
  await ctx.waitFor(() => surface.getActualSize().width === 200)
  content.style.overflow = 'hidden'
  layout(content)
  await ctx.waitFor(() => Boolean(content.ios.layer.mask))
  layout(content)
  ctx.assert('hidden clip survives layout', Boolean(content.ios.layer.mask), true)
  content.style.overflow = 'visible'
  layout(content)
  await ctx.waitFor(() => !content.ios.layer.mask)
  ctx.assert('visible content is unmasked again', Boolean(content.ios.layer.mask), false)

  const primitive: ProbeView = await ctx.waitFor(() => ctx.find('smooth-primitive'))
  await ctx.waitFor(() => primitive.getActualSize().width === 200)
  ctx.assert('primitive leaves overflow visible by default', Boolean(primitive.ios.layer.mask), false)
  primitive.style.overflow = 'hidden'
  layout(primitive)
  await ctx.waitFor(() => Boolean(primitive.ios.layer.mask))
  ctx.assert('hidden overflow clips the primitive', Boolean(primitive.ios.layer.mask), true)
  primitive.style.overflow = 'visible'
  layout(primitive)
  await ctx.waitFor(() => !primitive.ios.layer.mask)
  ctx.assert('visible overflow clears the primitive clip', Boolean(primitive.ios.layer.mask), false)
}
