# @octane-xplat/scrollbars

Add custom scrollbars to a web panel while keeping browser wheel, touch, and keyboard scrolling. Use this package in a web component such as `Activity.web.tsrx`.

```tsx
import { ScrollArea } from '@octane-xplat/scrollbars'

export function Activity({ entries }: { entries: string[] }) {
  return (
    <ScrollArea height={240} label="Activity history">
      {entries.map((entry) => <p>{entry}</p>)}
    </ScrollArea>
  )
}
```

The bar appears when you scroll, hover, focus, or drag. Set `visibility="always"` to keep it visible while content overflows. The label names the viewport and its custom control. In forced-colors mode the browser draws the scrollbar.

```tsx
<ScrollArea height={240} label="Activity history" visibility="always">
  {entries.map((entry) => <p>{entry}</p>)}
</ScrollArea>
```

For a `VirtualList`, create a target from its existing handle and render `Scrollbars` alongside it. The list keeps its own viewport and scroll commands.

```tsx
import { useMemo, useState } from 'octane'
import { VirtualList, type VirtualListHandle } from '@octane-xplat/ui'
import { Scrollbars, createVirtualListScrollbarTarget } from '@octane-xplat/scrollbars'

export function Results({ rows }: { rows: { id: string; title: string }[] }) {
  const [list, setList] = useState<VirtualListHandle | null>(null)
  const target = useMemo(() => createVirtualListScrollbarTarget(list), [list])

  return (
    <>
      <VirtualList
        ref={setList}
        style={{ height: 240 }}
        items={rows}
        keyExtractor={(row) => row.id}
        renderItem={(row) => <p>{row.title}</p>}
      />
      <Scrollbars target={target} label="Search results" />
    </>
  )
}
```

For an editor, use the element that scrolls as the viewport. Pass a normal-flow content wrapper that spans the full scrollable extent and can host a zero-height anchor as its first child. If the editor lays out content independently, connect its layout event through `subscribeLayout`.

```tsx
const target = createElementScrollbarTarget(editorViewport, {
  axis: 'both',
  content: editorContentWrapper,
})
const controls = <Scrollbars target={target} label="Draft editor" />
```
