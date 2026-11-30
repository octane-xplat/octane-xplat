### Select a color by clicking or tapping the color grid

Use `shouldSelectOnPress` on `ColorPicker` or `ColorArea` to update the color as soon as you press on the grid. The flag also enables this behavior on the picker's hue strip. Drag to adjust the color, then release to commit it. DevTools keeps the selected color visible as the app confirms the change.

```tsx
import { ColorPicker } from '@octane-xplat/ui'

export const Picker = () => <ColorPicker defaultValue="#4488ff" shouldSelectOnPress />
```

[Color controls documentation](https://octane-xplat.goddardai.org/components#color-controls)
