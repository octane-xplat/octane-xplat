### Give UI primitives smooth corners

Use the same `corners` prop on views, stacks, cards, buttons, badges, form controls, and other styled surfaces on web, iOS, Android, and macOS.

```tsx
import { Button } from '@octane-xplat/ui'

export function SaveButton(props: { save: () => void }) {
  return <Button corners={12} label="Save" onPress={props.save} />
}
```

[Shape the corners of a UI primitive](https://octane-xplat.goddardai.org/primitives#shape-the-corners-of-a-ui-primitive).
