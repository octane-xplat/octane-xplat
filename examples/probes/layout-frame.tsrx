/** @jsxImportSource @octane-xplat/jsx */
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'
import { RichText, RichTextSpan, TextArea, View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../tools/probe/context'

const contentSize = { width: 1100, height: 760 }
const regions = [
  { id: 'narrow', width: 362 },
  { id: 'wide', width: 880 },
]

const gutter = 48
const left = 18
const top = 12
const labelHeight = 20
const text = 'Details for the next proposal.'
const editorHeight = 100
const editorValue = Array(20).fill('Editor line').join('\n')

export default function LayoutFrameProbe() @{
  <View style={{ paddingLeft: left, paddingTop: top }}>
    @for (const region of regions; key region.id) {
      <View style={{ width: region.width, paddingLeft: gutter, paddingRight: gutter }}>
        <View id={region.id + '-content'}>
          <RichText
            id={region.id + '-description'}
            style={{ display: 'block', width: '100%', height: labelHeight, fontSize: 14 }}
          >
            <RichTextSpan text={text} />
          </RichText>
        </View>
      </View>
    }
    <TextArea
      id="editor"
      label="Multiline description"
      defaultValue={editorValue}
      style={{ height: editorHeight }}
    />
  </View>
}

export async function run(ctx: ProbeContext) {
  if (ctx.target !== 'web' && ctx.target !== 'macos') {
    throw new Error('Run this layout probe on web or macOS')
  }

  const host = ctx.host
  const root =
    ctx.target === 'macos' && host && typeof host === 'object' && 'contentView' in host
      ? host.contentView
      : host

  const surface = createLayoutSurface(root)
  const selector = (id: string) => (ctx.target === 'web' ? '#' + id : id)
  const request = {
    scenario: 'layout-frame',
    checkpoint: 'initial',
    fixture: 'layout-frame',
    source: { revision: 'local', build: ctx.runId },
    contentSize,
  }

  const snapshot = await measureLayout(surface, {
    ...request,
    targets: {
      narrowContent: selector('narrow-content'),
      narrowDescription: selector('narrow-description'),
      wideContent: selector('wide-content'),
      wideDescription: selector('wide-description'),
    },
    facets: ['frame'],
  })

  ctx.record('layout', snapshot)

  const editor = await measureLayout(surface, {
    ...request,
    targets: { editor: selector('editor') },
    facets: ['frame', 'value'],
  })

  ctx.record('editor', editor)

  ctx.assert('all frames available', snapshot.issues.length, 0)
  for (const [index, region] of regions.entries()) {
    const contentFrame = snapshot.nodes[region.id + 'Content']?.reading.frame
    const labelFrame = snapshot.nodes[region.id + 'Description']?.reading.frame
    const expected = {
      x: left + gutter,
      y: top + index * labelHeight,
      width: region.width - 2 * gutter,
      height: labelHeight,
    }

    ctx.assert(region.id + ' View frame', JSON.stringify(contentFrame), JSON.stringify(expected))
    ctx.assert(region.id + ' RichText frame', JSON.stringify(labelFrame), JSON.stringify(expected))
  }

  ctx.assert('editor readings available', editor.issues.length, 0)
  ctx.assert(
    'editor frame stays at its layout height',
    editor.nodes.editor?.reading.frame?.height,
    editorHeight,
  )

  ctx.assert(
    'editor value includes offscreen text',
    editor.nodes.editor?.reading.value,
    editorValue,
  )
}
