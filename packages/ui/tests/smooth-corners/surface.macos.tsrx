/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import { SmoothCorners, Stack, View } from '@octane-xplat/ui'
import { applySmoothClip, applySmoothShadow } from '../../src/components/layout/smooth-corners/apply.macos'
import type { ProbeContext } from '../../../../tools/probe/context'

declare const NSView: any
declare function CGPathGetBoundingBox(path: unknown): { size: { width: number; height: number } }
declare function CGPathEqualToPath(first: unknown, second: unknown): boolean
declare function CGPathContainsPoint(path: unknown, transform: null, point: { x: number; y: number }, evenOdd: boolean): boolean

let updateOverflow: ((overflow: 'hidden' | 'visible') => void) | undefined
let updateCorners: ((corners: number | undefined) => void) | undefined
let updateOutlineOffset: ((offset: number) => void) | undefined

export default function SurfaceProbe() @{
  const [overflow, setOverflow] = useState<'hidden' | 'visible'>('visible')
  const [corners, setCorners] = useState<number | undefined>(9999)
  const [outlineOffset, setOutlineOffset] = useState(3)
  updateOverflow = setOverflow
  updateCorners = setCorners
  updateOutlineOffset = setOutlineOffset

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
    <View
      id="smooth-pill"
      {corners}
      style={{
        width: 150, height: 40, overflow, backgroundColor: '#dbeafe',
        borderRadius: 8, borderWidth: 2, borderColor: '#245',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.35)',
        outlineWidth: 2, outlineStyle: 'solid', outlineColor: '#245', outlineOffset,
      }}
    >
      <label text="Pill" />
    </View>
    <View
      id="smooth-gradient"
      corners={18}
      style={{
        width: 140, height: 60,
        backgroundImage: 'linear-gradient(90deg, #fff, #245)',
        boxShadow: 'inset 0 1px 3px 2px rgba(0, 0, 0, 0.5)',
      }}
    />
    <Stack id="smooth-scroll" corners={12} isScrollable width={150} height={72}>
      <View style={{ height: 180, flexShrink: 0 }} />
    </Stack>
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
  const fill = await ctx.waitFor(() => {
    const layer = pill.layer?.sublayers?.objectAtIndex(0)
    return layer?.path && layer.fillColor ? layer : undefined
  })
  const pillSize = CGPathGetBoundingBox(fill.path).size
  ctx.assert('primitive pill path spans its width', Math.abs(pillSize.width - 150) < 1e-6, true)
  ctx.assert('primitive pill path spans its height', Math.abs(pillSize.height - 40) < 1e-6, true)
  ctx.assert('paint cuts away the pill corner', CGPathContainsPoint(fill.path, null, { x: 1, y: 1 }, false), false)
  ctx.assert('visible primitive leaves its children unmasked', Boolean(pill.layer.mask), false)
  const border = pill.layer.sublayers.objectAtIndex(1)
  ctx.assert('border follows the fill', CGPathEqualToPath(border.mask.path, fill.path), true)
  ctx.assert('border stroke has its own paint', border.sublayers.objectAtIndex(0).lineWidth, 4)

  updateOverflow!('hidden')
  await ctx.waitFor(() => Boolean(pill.layer.mask?.path), { timeout: 3000 })
  ctx.assert('hidden overflow uses the same curve as the fill', CGPathEqualToPath(pill.layer.mask.path, fill.path), true)
  const siblings = pill.layer.superlayer.sublayers
  const shadows = Array.from({ length: Number(siblings.count) }, (_, index) => siblings.objectAtIndex(index))
    .filter((layer) => layer.shadowPath)
  ctx.record('shadow geometry', shadows.map((layer) => {
    const { width, height } = CGPathGetBoundingBox(layer.shadowPath).size
    return { width, height, blur: layer.shadowRadius }
  }))
  const shadow = shadows.find((layer) => CGPathGetBoundingBox(layer.shadowPath).size.width === 150)
  ctx.assert('outset shadow stays on a sibling layer', Boolean(shadow), true)
  ctx.assert('unspread shadow uses the fill path', Boolean(shadow && CGPathEqualToPath(shadow.shadowPath, fill.path)), true)

  const outlineLayer = (pad: number) => {
    const layers = pill.layer.superlayer.sublayers
    return Array.from({ length: Number(layers.count) }, (_, index) => layers.objectAtIndex(index))
      .find((layer) => layer.bounds.origin.x === -pad && layer.sublayers?.count > 0)
  }
  const outline = await ctx.waitFor(() => outlineLayer(5), { timeout: 3000 })
  const band = outline.sublayers.objectAtIndex(0)
  const bandCovers = (layer: any, x: number, y: number) =>
    CGPathContainsPoint(layer.path, null, { x, y }, true) &&
    CGPathContainsPoint(layer.mask.path, null, { x, y }, true)
  ctx.assert('solid outline paints outside the hidden host mask', bandCovers(band, 75, 44), true)
  ctx.assert('solid outline leaves an offset gap', bandCovers(band, 75, 42), false)
  ctx.assert('solid outline stops at the authored width', bandCovers(band, 75, 46), false)
  ctx.assert('solid outline follows the cut away pill corner', bandCovers(band, -4.5, 44.5), false)
  updateOutlineOffset!(-1)
  const crossing = await ctx.waitFor(() => {
    const host = outlineLayer(1)
    return host?.sublayers.count === 2 ? host : undefined
  }, { timeout: 3000 })
  ctx.assert('a negative outline offset straddles the edge', (
    bandCovers(crossing.sublayers.objectAtIndex(0), 75, 40.5) &&
    bandCovers(crossing.sublayers.objectAtIndex(1), 75, 39.5)
  ), true)

  updateOverflow!('visible')
  await ctx.waitFor(() => !pill.layer.mask, { timeout: 3000 })
  ctx.assert('visible overflow removes the primitive mask', Boolean(pill.layer.mask), false)
  updateCorners!(undefined)
  await ctx.waitFor(() => pill.layer.cornerRadius === 8, { timeout: 3000 })
  ctx.assert('removing corners restores CSS radius', pill.layer.cornerRadius, 8)
  ctx.assert('removing corners removes the shaped fill', Boolean(fill.superlayer), false)
  ctx.assert('removing corners removes its sibling outline', Boolean(crossing.superlayer), false)
  ctx.assert('removing corners restores the background color', Boolean(pill.layer.backgroundColor), true)

  const gradient = await ctx.waitFor(() => ctx.find('smooth-gradient'))
  const gradientLayers = await ctx.waitFor(() => {
    const layers = gradient.layer?.sublayers
    return layers?.count >= 2 ? layers : undefined
  })
  const background = gradientLayers.objectAtIndex(0)
  const inset = gradientLayers.objectAtIndex(1)
  ctx.assert('gradient keeps its own smooth mask', Boolean(background.mask?.path), true)
  ctx.assert('inset shadow uses the smooth background outline', CGPathEqualToPath(inset.mask.path, background.mask.path), true)
  ctx.assert('inset shadow paints a path with a hole', Boolean(inset.sublayers.objectAtIndex(0).path), true)
  ctx.assert('gradient and inset shadow leave the primitive unmasked', Boolean(gradient.layer.mask), false)

  const scroll = await ctx.waitFor(() => {
    const host = ctx.find('smooth-scroll')
    return host?.documentView?.frame.size.height > host?.contentView?.bounds.size.height
      ? host
      : undefined
  })
  const clipView = scroll.contentView
  const start = clipView.bounds.origin.y
  clipView.scrollToPoint({ x: 0, y: start > 0 ? 0 : 80 })
  scroll.reflectScrolledClipView(clipView)
  ctx.assert('rounded viewport still scrolls its document', clipView.bounds.origin.y !== start, true)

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
