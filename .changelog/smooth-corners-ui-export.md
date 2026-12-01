### Import SmoothCorners from UI

Import `SmoothCorners` alongside your other UI components. Use it when a smooth surface needs a border or shadow drawn along its curve.

```tsx
import { SmoothCorners, Text } from '@octane-xplat/ui'

export function Status() {
  return <SmoothCorners corners={16}><Text>Ready</Text></SmoothCorners>
}
```

See the [SmoothCorners guide](https://octane-xplat.goddardai.org/package-smooth-corners).
