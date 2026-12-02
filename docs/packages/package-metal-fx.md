# Add a liquid-metal border with MetalFx

> Add an animated metal ring to a button or another control.

Give a button an animated metal ring while keeping its label, focus, and press action. MetalFx uses [Xplat Canvas](./package-canvas.md) to draw the ring and shows a static border when the device cannot start WebGL.

From your app directory, install the package.

```sh
bun add @octane-xplat/metal-fx
```

Add this component to a screen. The frame is 160 units wide and the gold ring follows the system's light or dark preference.

```tsx
import { MetalFx } from '@octane-xplat/metal-fx'
import { Button } from '@octane-xplat/ui'

export function UpgradeButton(props: { onUpgrade: () => void }) {
  return (
    <MetalFx preset="gold" style={{ width: 160 }}>
      <Button label="Upgrade to Pro" onPress={props.onUpgrade} />
    </MetalFx>
  )
}
```

Use `paused` for a still ring or `strength` to make it less prominent. MetalFx also holds a still frame when the system requests reduced motion.

```tsx
<MetalFx preset="silver" paused strength={0.6} style={{ width: 160 }}>
  <Button label="Details" />
</MetalFx>
```

MetalFx creates a WebGL context for each ring. Check the effect on your target devices before using it on many visible controls. [Canvas setup and availability](./package-canvas.md#keep-a-fallback-when-drawing-is-unavailable)

The shader and palettes are adapted from [Beast MetalFX](https://github.com/beastjs/metal-fx), based on [Jakub Antalik’s original](https://github.com/Jakubantalik/metal-fx).

[Generated API reference](https://octane-xplat.goddardai.org/api-metal-fx).
