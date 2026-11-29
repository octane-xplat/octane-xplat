### Clip a view, button, or card to smooth corners

Give a UI primitive a smooth outline and keep its contents inside the curve on web, iOS, Android, and macOS.

```tsx
import { Button } from '@octane-xplat/ui'

export function SaveButton(props: { save: () => void }) {
  return <Button corners={12} label="Save" onPress={props.save} />
}
```

[Shape the corners of a view, button, or card](https://octane-xplat.goddardai.org/primitives#shape-the-corners-of-a-view-button-or-card).
