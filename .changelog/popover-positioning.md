### Adjust anchored popover placement

Use `crossOffset` to shift a popover sideways along its trigger and `containerPadding` to give it room at the edges of the viewport. Both props default to zero.

```tsx
import { Popover, Text } from '@octane-xplat/ui'

export function Details({ anchor }: { anchor: { current: unknown } }) {
  return (
    <Popover anchor={anchor} defaultOpen placement="bottom" offset={6} crossOffset={8} containerPadding={8}>
      <Text>Trip details</Text>
    </Popover>
  )
}
```

[Popover placement guide](https://octane-xplat.goddardai.org/primitives#position-a-popover)
