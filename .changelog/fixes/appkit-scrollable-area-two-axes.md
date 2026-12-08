### Scroll in both directions in a macOS ScrollableArea

A macOS `ScrollableArea` with `axis="both"` could fail to mount. AppKit now measures the content in both directions and keeps the two offsets in the same native scroll view.

```tsx
import { ScrollableArea } from '@octane-xplat/ui'

<ScrollableArea axis="both" width={320} height={240} label="Canvas">
  <WideCanvas />
</ScrollableArea>
```

See [scrollable content](https://octane-xplat.goddardai.org/primitives#move-a-scroll-viewport).
