### Use smooth corners on Linux GTK with GJS

In a GTK app using GJS, use `corners` on a `View` or `Button`, or import `SmoothCorners` to set an explicit border and shadow. Mason shapes the background, uniform solid borders, shadows, and solid outlines. Set `overflow: 'hidden'` to clip child drawing while keeping the outer shadow visible. GTK can still send pointer input to a child in a clipped corner.

```tsx
import { Button } from '@octane-xplat/ui'

export function SavePill(props: { save: () => void }) {
  return <Button corners={1000} label="Save" onPress={props.save} />
}
```

See [primitive corners](https://octane-xplat.goddardai.org/primitives#shape-the-corners-of-a-ui-primitive).
