/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import { SmoothCorners } from '@octane-xplat/ui'
import { applySmoothClip, applySmoothShadow } from '../../src/components/layout/smooth-corners/apply.macos'
import { useCornerHost } from '../../src/components/layout/smooth-corners/host.macos.tsrx'
import type { ProbeContext } from '../../../../tools/probe/context'

declare const NSView: any
declare function CGPathGetBoundingBox(path: unknown): { size: { width: number; height: number } }

let updateOverflow: ((overflow: 'hidden' | 'visible') => void) | undefined

export default function SurfaceProbe() @{
  const primitiveRef = useCornerHost(9999)
  const [overflow, setOverflow] = useState<'hidden' | 'visible'>('visible')
  updateOverflow = setOverflow

  <masonview>
    <SmoothCorners
      id="smooth-owner"
      corners={24}
      border={{ width: 2, color: '#00f8' }}
      shadow={{ blur: 8, spread: 3 }}
      style={{ width: 200, height: 120, backgroundColor: '#dbeafe', overflow }}
    >
      <label text="Smooth surface" />
    </SmoothCorners>
    <masonview id="smooth-pill" ref={primitiveRef} style={{ width: 150, height: 40 }} />
  </masonview>
}

export async function run(ctx: ProbeContext) {
  const content = await ctx.waitFor(() => ctx.find('smooth-owner'))

  await ctx.waitFor(() => content.frame?.size.width > 0)
  ctx.assert('visible component content is unmasked', Boolean(content.layer?.mask), false)
  ctx.record('component geometry', ctx.inspect('smooth-owner'))

  updateOverflow!('hidden')
  await ctx.waitFor(() => Boolean(content.layer?.mask?.path), { timeout: 3000 })
  ctx.assert('authored hidden overflow clips component content', Boolean(content.layer.mask.path), true)
  ctx.assert('content clip layer fills the host', content.layer.mask.frame.size.width, content.bounds.size.width)
  ctx.assert('shadow stays on the outer layer with hidden overflow', Boolean(content.superview.layer?.shadowPath), true)
  updateOverflow!('visible')
  await ctx.waitFor(() => !content.layer?.mask, { timeout: 3000 })
  ctx.assert('authored visible overflow clears the content mask', Boolean(content.layer?.mask), false)

  const pill = await ctx.waitFor(() => ctx.find('smooth-pill'))
  await ctx.waitFor(() => Boolean(pill.layer?.mask?.path))
  const pillSize = CGPathGetBoundingBox(pill.layer.mask.path).size
  ctx.assert('primitive pill path spans its width', Math.abs(pillSize.width - 150) < 1e-6, true)
  ctx.assert('primitive pill path spans its height', Math.abs(pillSize.height - 40) < 1e-6, true)

  const view = NSView.alloc().initWithFrame({
    origin: { x: 0, y: 0 },
    size: { width: 200, height: 120 },
  })

  const props = {
    corners: { radius: 24, curve: 'squircle' as const },
    border: { width: 2, color: '#00f8' },
    shadow: { blur: 8, spread: 3 },
  }

  applySmoothClip(view, 200, 120, props)
  ctx.assert('native mask contains a CGPath', Boolean(view.layer.mask?.path), true)

  const first = view.layer.mask.path

  applySmoothClip(view, 240, 120, props)
  ctx.assert('resize replaces mask path', view.layer.mask.path !== first, true)
  applySmoothShadow(view, 240, 120, props)
  ctx.assert('native shadow has a CGPath', Boolean(view.layer.shadowPath), true)
  const shadowSize = CGPathGetBoundingBox(view.layer.shadowPath).size
  ctx.assert('spread adds six points to the shadow width', Math.abs(shadowSize.width - 246) < 1e-6, true)
  ctx.assert('spread adds six points to the shadow height', Math.abs(shadowSize.height - 126) < 1e-6, true)
  applySmoothClip(view, 240, 120, props, false)
  ctx.assert('visible removes owned mask', Boolean(view.layer.mask), false)
  applySmoothShadow(view, 240, 120, { corners: 24 })
  ctx.assert('shadow removal clears path', Boolean(view.layer.shadowPath), false)
  ctx.assert('shadow removal clears opacity', view.layer.shadowOpacity, 0)
}
