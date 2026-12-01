### Import SmoothCorners from UI

**Breaking change**. Import `SmoothCorners` and its types from `@octane-xplat/ui`. Remove `@octane-xplat/smooth-corners` from your dependencies after updating your imports.

```tsx
import { SmoothCorners, Text } from '@octane-xplat/ui'

export function Status() {
  return <SmoothCorners corners={16}><Text>Ready</Text></SmoothCorners>
}
```

See the [SmoothCorners guide](https://octane-xplat.goddardai.org/package-smooth-corners).
