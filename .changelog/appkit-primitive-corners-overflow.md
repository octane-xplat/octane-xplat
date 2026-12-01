### Let content extend beyond smooth primitive corners on macOS

**Breaking change**. AppKit primitives now keep children visible outside a smooth corner by default. Add `overflow: 'hidden'` to keep clipping children to the curve. The background, uniform solid border, solid CSS outline, and box shadow follow the shape.

```tsx
import { View } from '@octane-xplat/ui'

export function Panel({ children }: { children: unknown }) {
  return <View corners={20} style={{ overflow: 'hidden' }}>{children}</View>
}
```

See [primitive corners](https://octane-xplat.goddardai.org/primitives#shape-the-corners-of-a-ui-primitive).
