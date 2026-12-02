/** @jsxImportSource @octane-xplat/jsx */
import '@octane-xplat/ui/theme/tokens.css'
import '@octane-xplat/ui/theme/chrome.css'
import './text-sizing.css'
import { styled, Text, TextArea, View } from '@octane-xplat/ui'
import { useState } from 'octane'
import type { ProbeContext } from '../../../../../tools/probe/context'

const sentence = 'Alpha beta gamma delta'
const longValue = 'First\nSecond\nThird\nFourth'
const StyledText = styled(Text, { base: 'text-sizing-label text-sizing-leading', variants: {} })
type Sizing = {
  rows: number
  leading?: boolean
  width: number
  value: string
  maxRows?: number
  fixed?: boolean
  label?: string
}
let update: (sizing: Sizing) => void

function Example() {
  const [sizing, setSizing] = useState<Sizing>({ rows: 3, width: 280, value: '', maxRows: 3 })
  update = setSizing

  return (
    <View className="text-sizing-column">
      <StyledText id="leading-label">Portable text</StyledText>
      <Text id="normal-label" className="text-sizing-label">Portable text</Text>
      <Text id="rich-label" className="text-sizing-label text-sizing-leading">
        <Text style={{ fontWeight: 'bold' }}>Portable</Text>{' text'}
      </Text>
      <Text
        id="wrapping-label"
        className={['text-sizing-label', sizing.leading && 'text-sizing-leading']}
        style={{ width: sizing.width }}
      >
        {sizing.label ?? sentence}
      </Text>
      <TextArea id="one-row" rows={1} className="text-sizing-area" placeholder="One row" />
      <TextArea id="three-rows" rows={3} className="text-sizing-area" placeholder="Three rows" />
      <TextArea id="default-leading" rows={3} style={{ width: 280 }} />
      <TextArea
        id="controlled-rows"
        rows={sizing.rows}
        value=""
        className={[
          'text-sizing-area',
          sizing.leading && 'text-sizing-leading',
          sizing.fixed && 'text-sizing-fixed',
        ]}
      />
      <TextArea
        id="growing-rows"
        rows={1}
        autoGrow
        maxRows={sizing.maxRows}
        value={sizing.value}
        className="text-sizing-area"
        style={{ width: sizing.width }}
      />
    </View>
  )
}

export async function run(ctx: ProbeContext) {
  await ctx.mount(Example)
  const native = ctx.target === 'macos'
  const labelHeight = (id: string) => {
    const box = ctx.inspect(id)
    return box.alignmentRect?.height ?? box.frame?.height
  }
  const area = (id: string) => {
    const editor = ctx.find(id)
    if (!native) {
      const { width, height } = editor.getBoundingClientRect()
      return { height, width, documentHeight: editor.scrollHeight }
    }
    const { width, height } = editor.enclosingScrollView.frame.size
    const { width: insetX, height: insetY } = editor.textContainerInset
    return { height, width, documentHeight: editor.frame.size.height, insetX, insetY }
  }
  const settled = () => new Promise((resolve) => setTimeout(resolve, 100))
  const ids = ['one-row', 'three-rows', 'default-leading', 'controlled-rows', 'growing-rows']
  await ctx.waitFor(() => ids.every((id) => ctx.find(id)))
  await settled()

  const first = area('one-row')
  const third = area('three-rows')
  ctx.record('initial text geometry', {
    leading: labelHeight('leading-label'),
    normal: labelHeight('normal-label'),
    rich: labelHeight('rich-label'),
    areas: Object.fromEntries(ids.map((id) => [id, area(id)])),
  })
  ctx.assert('plain text uses explicit leading', labelHeight('leading-label'), 30)
  ctx.assert('normal line uses natural height', labelHeight('normal-label')! < 30, true)
  ctx.assert('formatted text uses explicit leading', labelHeight('rich-label'), 30)
  ctx.assert('same authored editor width', first.width, 280)
  ctx.assert('one row includes editor padding', first.height, 29)
  ctx.assert('three rows include editor padding', third.height, 71)
  ctx.assert('default chrome three-row height', area('default-leading').height, 68)
  ctx.assert('controlled and uncontrolled empty rows match', area('controlled-rows').height, third.height)
  if (native) {
    ctx.assert('native editor horizontal inset', first.insetX, 8)
    ctx.assert('native editor vertical inset', first.insetY, 4)
  }

  update({ rows: 2, leading: true, width: 120, value: longValue, maxRows: 3 })
  await settled()
  ctx.record('narrow editor and label geometry', {
    text: labelHeight('wrapping-label'),
    fixed: area('controlled-rows'),
    growing: area('growing-rows'),
  })
  ctx.assert('narrow label wraps into two explicit lines', labelHeight('wrapping-label'), 60)
  ctx.assert('row and class updates apply both lines and padding', area('controlled-rows').height, 68)
  ctx.assert('controlled text grows up to maxRows', area('growing-rows').height, 71)
  if (native) {
    const growing = area('growing-rows')
    ctx.assert('the native document scrolls past the cap', growing.documentHeight > growing.height, true)
  }

  update({ rows: 2, leading: true, width: 280, value: longValue, fixed: true })
  await settled()
  ctx.assert('widened label returns to one explicit line', labelHeight('wrapping-label'), 30)
  ctx.assert('authored CSS height wins over rows', area('controlled-rows').height, 45)
  if (native) {
    ctx.assert('removing maxRows releases the native cap', area('growing-rows').height, 92)
  }

  update({ rows: 1, width: 280, value: '' })
  await settled()
  ctx.assert('dropping leading restores natural label height', labelHeight('wrapping-label'), labelHeight('normal-label'))
  ctx.assert('dropping explicit height restores row sizing', area('controlled-rows').height, first.height)
  ctx.assert('clearing controlled text shrinks the editor', area('growing-rows').height, first.height)

  const wrappedValue = 'One two three four five six'
  update({ rows: 1, width: 280, value: wrappedValue })
  await settled()
  const wide = area('growing-rows')
  update({ rows: 1, width: 120, value: wrappedValue })
  await settled()
  const narrow = area('growing-rows')
  ctx.record('autoGrow on resize', { wide, narrow })
  ctx.assert('editor width follows an update', narrow.width, 120)
  ctx.assert('narrowing the editor grows wrapped content', narrow.height > wide.height, true)

  const fixedWidth = { rows: 1, leading: true, width: 120, value: '' }
  update({ ...fixedWidth, label: 'Alpha' })
  await settled()
  ctx.assert('short text takes one explicit line at fixed width', labelHeight('wrapping-label'), 30)
  update(fixedWidth)
  await settled()
  ctx.assert('longer text wraps with explicit leading at the same width', labelHeight('wrapping-label'), 60)
  update({ ...fixedWidth, label: 'Alpha' })
  await settled()
  ctx.assert('shorter text restores one explicit line at the same width', labelHeight('wrapping-label'), 30)
}
