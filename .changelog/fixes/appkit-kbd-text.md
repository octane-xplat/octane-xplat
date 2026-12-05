### Render keyboard shortcut labels on macOS

A plain string inside `Kbd` now displays its shortcut label in AppKit. Previously, the keycap appeared empty. You can also pass a `Text` child to style the label.

```tsx
import { Kbd } from '@octane-xplat/ui'

export function SearchShortcut() {
  return <Kbd>⌘K</Kbd>
}
```

[Text components](https://octane-xplat.goddardai.org/components#text)
