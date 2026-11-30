### Select a color by clicking or tapping the color grid

Use `shouldSelectOnPress` on `ColorPicker` or `ColorArea` to select the saturation and brightness under the pointer. Dragging follows the pointer from that point. DevTools uses this interaction and keeps the selected color visible as the app confirms the change.

```tsx
import { ColorPicker } from '@octane-xplat/ui'

export const Picker = () => <ColorPicker defaultValue="#4488ff" shouldSelectOnPress />
```

[Color controls documentation](https://octane-xplat.goddardai.org/components#color-controls)
