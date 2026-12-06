/** @jsxImportSource @octane-xplat/jsx */
import { List, ListItem, ScrollableArea, Text, View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../../tools/probe/context'
import './list-percentage-width.css'

const gutter = 14
const fraction = 0.94
const longMessage =
  'The next message contains a few more words so it wraps onto multiple lines at the intended width.'

const rows = [
  { id: 'percent', text: longMessage },
  { id: 'points', text: longMessage },
  { id: 'short', text: 'A short message.' },
]

export default function ListPercentageWidth({ width = 304 }: { width?: number }) @{
  <ScrollableArea id="list-width-viewport" axis="block" width={width} height={108}>
    <List id="list-width-list" className="list-width-list" listStyle="decimal">
      @for (const row of rows; key row.id) {
        <ListItem
          id={row.id}
          className="list-width-row"
          style={
            row.id === 'points' ? { maxWidth: (width - 2 * gutter) * fraction } : undefined
          }
          label={
            <View id={row.id + '-bubble'} className="list-width-bubble">
              <Text type="inherit">{row.text}</Text>
            </View>
          }
        />
      }
    </List>
  </ScrollableArea>
}

export async function run(ctx: ProbeContext) {
  const frame = (id: string) => {
    const reading = ctx.inspect(id)
    const result = reading.rootFrame ?? reading.frame

    if (!result) {
      throw new Error('Missing layout frame for ' + id)
    }

    return result
  }

  for (const width of [304, 264]) {
    await ctx.mount(ListPercentageWidth, { width })
    await ctx.waitFor(() => ctx.find('short'))

    const list = frame('list-width-list')
    const percent = frame('percent')
    const points = frame('points')
    const percentBubble = frame('percent-bubble')
    const pointsBubble = frame('points-bubble')
    const short = frame('short')
    const shortBubble = frame('short-bubble')
    const expected = (width - 2 * gutter) * fraction

    ctx.record('list-' + width, {
      list,
      percent,
      points,
      percentBubble,
      pointsBubble,
      short,
      shortBubble,
    })

    ctx.assert('list fills the viewport at ' + width, list.width, width)
    ctx.assert(
      'percentage resolves against the inner list at ' + width,
      Math.abs(percent.width - expected) <= 0.5,
      true,
    )

    ctx.assert(
      'percentage matches the point cap at ' + width,
      Math.abs(percent.width - points.width) <= 0.5,
      true,
    )

    ctx.assert(
      'row ends at the list gutter at ' + width,
      Math.abs(list.x + list.width - percent.x - percent.width - gutter) <= 0.5,
      true,
    )

    ctx.assert(
      'bubble wraps like the point cap at ' + width,
      percentBubble.height,
      pointsBubble.height,
    )

    ctx.assert(
      'short row stays narrower than the cap at ' + width,
      short.width < percent.width,
      true,
    )

    ctx.assert('short bubble fits on one line at ' + width, shortBubble.height, 37)
  }
}
