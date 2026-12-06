/** @jsxImportSource @octane-xplat/jsx */
import { createLayoutSurface, inspectLayout } from '@octane-xplat/platform/layout-testing'
import { Dialog, RichText, RichTextSpan, Text, View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../tools/probe/context'

const contentSize = { width: 640, height: 480 }

export default function LayoutInspectionProbe() @{
  <View>
    // Compare a Text leaf's resolved inset with its layout and font inputs.
    <Text id="inspect-padded" style={{ display: 'block', paddingLeft: 8, fontSize: 32 }}>
      What should we list?
    </Text>
    <RichText id="inspect-rich" style={{ display: 'block', width: 198, fontSize: 32 }}>
      <RichTextSpan text="What should we list?" />
      <RichTextSpan text=" Help" style={{ fontSize: 13, letterSpacing: -0.8 }} />
    </RichText>
    // The inner surface and its generated clipping ancestors have independent paint.
    <Dialog defaultOpen accessibilityLabel="Inspect layers" width={300}>
      <View id="inspect-surface" style={{ height: 48, backgroundColor: '#795c03' }} />
    </Dialog>
  </View>
}

export async function run(ctx: ProbeContext) {
  if (ctx.target !== 'web' && ctx.target !== 'macos') {
    throw new Error('Run this inspection probe on web or macOS')
  }

  const host = ctx.host
  const root =
    ctx.target === 'macos' && host && typeof host === 'object' && 'contentView' in host
      ? host.contentView
      : host
  const selector = (id: string) => (ctx.target === 'web' ? '#' + id : id)
  const surface = createLayoutSurface(root)
  const request = {
    scenario: 'layout-inspection',
    checkpoint: 'initial',
    fixture: 'layout-inspection',
    source: { revision: 'local', build: ctx.runId },
    contentSize,
  }

  const result = await inspectLayout(surface, {
    ...request,
    surfaceId: 'page',
    targets: { padded: selector('inspect-padded'), rich: selector('inspect-rich') },
    properties: ['padding-left', 'font-size'],
    include: ['text'],
    snapshotFacets: ['frame'],
  })
  ctx.record('text', result)
  const padded = result.nodes.padded
  const rich = result.nodes.rich
  ctx.assert('inspection and snapshot targets resolved', result.issues.length, 0)
  ctx.assert(
    'snapshot uses the same layout box',
    JSON.stringify(result.layoutSnapshot?.nodes.padded?.reading.frame),
    padded?.geometry.layout.status === 'observed'
      ? JSON.stringify(padded.geometry.layout.value)
      : undefined,
  )
  if (ctx.target === 'macos') {
    const resolved = padded?.resolved['padding-left']
    ctx.assert(
      'Core resolved padding',
      resolved?.status === 'observed' ? resolved.value : undefined,
      8,
    )
    ctx.assert('Mason leaf readback exists', padded?.applied?.['padding-left']?.status, 'observed')
    const runs = rich?.text?.runs
    ctx.assert(
      'native attributed point size',
      runs?.status === 'observed' ? runs.value[0]?.font?.size : undefined,
      32,
    )
    const smallRun =
      runs?.status === 'observed' ? runs.value.find((run) => run.font?.size === 13) : undefined
    ctx.assert(
      'attributed text can use a different font size from the control',
      smallRun?.font?.size,
      13,
    )
    ctx.assert('an attributed run has a kern value', typeof smallRun?.kern, 'number')
    const layout = rich?.geometry.layout
    const frame = rich?.geometry.host
    ctx.assert(
      'host frame includes optical insets',
      frame?.status === 'observed' &&
        layout?.status === 'observed' &&
        frame.value.width > layout.value.width,
      true,
    )
  } else {
    const padding = padded?.resolved['padding-left']
    ctx.assert('resolved inset', padding?.status === 'observed' ? padding.value : undefined, '8px')
    ctx.assert('text fragments available', rich?.text?.fragments?.status, 'observed')
    ctx.assert(
      'font selection explicitly requires CDP',
      rich?.text?.actualFonts.status,
      'unavailable',
    )
  }

  // The browser modal portals to body. AppKit attaches its panel in the window.
  const overlayRoot: unknown =
    ctx.target === 'web' ? ctx.find('inspect-surface')?.ownerDocument.body : root
  const overlay = await inspectLayout(createLayoutSurface(overlayRoot), {
    ...request,
    surfaceId: 'dialog',
    targets:
      ctx.target === 'web'
        ? { panelContent: selector('inspect-surface'), shell: 'dialog' }
        : { panelContent: selector('inspect-surface') },
    properties: ['background-color'],
    include: ['surface'],
  })
  ctx.record('dialog', overlay)
  ctx.assert('overlay subject resolved', overlay.issues.length, 0)
  const parts = overlay.nodes.panelContent?.surface
  ctx.assert('paint inputs available', parts?.status, 'observed')
  if (ctx.target === 'web') {
    const shell = overlay.nodes.shell?.surface
    ctx.assert(
      'browser exposes computed backdrop inputs',
      shell?.status === 'observed' && shell.value.some((part) => part.role === 'backdrop'),
      true,
    )
  } else {
    ctx.assert(
      'generated shell clips',
      parts?.status === 'observed' &&
        parts.value.some((part) => part.role === 'panel-shell' && part.properties.masksToBounds),
      true,
    )
  }
}
