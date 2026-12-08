### Add custom scrollbars to web panels

Use `@octane-xplat/scrollbars` to add an auto-hiding track and draggable thumb to a panel, virtual list, or editor viewport. Wheel and touch scrolling still use the browser.

```tsx
import { ScrollArea } from '@octane-xplat/scrollbars'

<ScrollArea height={240} label="Activity history">
  <ActivityList />
</ScrollArea>
```

See [scrollable content](https://octane-xplat.goddardai.org/primitives).
