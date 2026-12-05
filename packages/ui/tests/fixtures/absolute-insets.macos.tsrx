/** @jsxImportSource @octane-xplat/jsx */
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'
import { View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../tools/probe/context'
import './absolute-insets.macos.css'

const contentSize = { width: 640, height: 120 }
const childStyle = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  width: 32,
  display: 'flex',
  flexDirection: 'column',
} as const

export default function AbsoluteInsets() {
  return (
    <View id="qa-stage" style={{ position: 'relative', ...contentSize }}>
      <View
        id="qa-right-parent"
        style={{ position: 'absolute', left: 400, top: 20, width: 200, height: 60 }}
      >
        <View id="qa-right-child-stylesheet" className="qa-right-child-stylesheet" />
        <View id="qa-right-child-inline" style={{ ...childStyle, right: 6 }} />
        <View id="qa-left-child" style={{ ...childStyle, left: 162 }} />
      </View>
    </View>
  )
}

export async function run(ctx: ProbeContext) {
  const root = await ctx.waitFor(() => {
    const stage = ctx.find('qa-stage')

    return ctx.inspect('qa-right-child-inline').frame?.height === 60 ? stage : undefined
  })

  const snapshot = await measureLayout(createLayoutSurface(root), {
    scenario: 'appkit-absolute-insets',
    checkpoint: 'initial',
    fixture: 'absolute-insets',
    source: { revision: 'local-probe-worktree', build: ctx.runId },
    contentSize,
    targets: {
      parent: 'qa-right-parent',
      stylesheet: 'qa-right-child-stylesheet',
      inlineRight: 'qa-right-child-inline',
      inlineLeft: 'qa-left-child',
    },
    facets: ['frame'],
  })

  ctx.record('layout', snapshot)
  ctx.assert('all selectors resolve', snapshot.issues.length, 0)

  const expectedChild = { x: 562, y: 20, width: 32, height: 60 }
  const expected = {
    parent: { x: 400, y: 20, width: 200, height: 60 },
    stylesheet: expectedChild,
    inlineRight: expectedChild,
    inlineLeft: expectedChild,
  }

  for (const [name, frame] of Object.entries(expected)) {
    const actual = snapshot.nodes[name]?.reading.frame

    ctx.assert(`${name} x`, actual?.x, frame.x)
    ctx.assert(`${name} y`, actual?.y, frame.y)
    ctx.assert(`${name} width`, actual?.width, frame.width)
    ctx.assert(`${name} height`, actual?.height, frame.height)
  }
}
