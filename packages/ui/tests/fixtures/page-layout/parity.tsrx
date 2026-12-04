/** @jsxImportSource @octane-xplat/jsx */
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'
import { View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../../tools/probe/context'

export default function LayoutParity() {
  return (
    <View
      id="parity-stage"
      style={{ width: 300, height: 140, display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <View id="parity-first" style={{ width: 200, height: 40 }} />
      <View id="parity-second" style={{ width: 180, height: 30 }} />
    </View>
  )
}

export async function run(ctx: ProbeContext) {
  const root = await ctx.waitFor(() => ctx.find('parity-stage'))
  const snapshot = await measureLayout(createLayoutSurface(root), {
    scenario: 'page-layout',
    checkpoint: 'initial',
    fixture: 'stacked-containers-v1',
    contentSize: { width: 640, height: 420 },
    source: { revision: 'local-probe-worktree', build: ctx.runId },
    targets: ctx.target === 'web'
      ? { first: '#parity-first', second: '#parity-second' }
      : { first: 'parity-first', second: 'parity-second' },
    facets: ['frame'],
  })
  ctx.record('layout', snapshot)
  ctx.assert('layout measurement is complete', snapshot.issues.length, 0)
  ctx.assert('first node width', snapshot.nodes.first?.reading.frame?.width, 200)
  ctx.assert('second node width', snapshot.nodes.second?.reading.frame?.width, 180)
  const first = snapshot.nodes.first?.reading.frame
  const second = snapshot.nodes.second?.reading.frame
  ctx.assert(
    'second node follows the first with a twelve-unit gap',
    first && second && second.y - first.y - first.height,
    12,
  )
}
