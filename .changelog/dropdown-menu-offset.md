### Set the gap under a dropdown menu button

Use `DropdownMenu.offset` to control how far an anchored menu opens from its button. It accepts the same units as `Popover.offset`.

```tsx
import { DropdownMenu } from '@octane-xplat/ui'

export function ViewActions() {
  return (
    <DropdownMenu
      button={{ label: 'View actions' }}
      offset={4}
      items={[{ type: 'action', key: 'refresh', label: 'Refresh' }]}
    />
  )
}
```

[Menu guide](https://octane-xplat.goddardai.org/app/menus#set-the-gap-between-the-button-and-menu)
