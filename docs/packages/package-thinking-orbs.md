# `@octane-xplat/thinking-orbs`

> Show what your app is doing with an animated dotted indicator.

Add a small orb while a search runs. A 20-unit orb fits beside text. Omit
`size` for the 64-unit version, which fits in an avatar slot.

```sh
bun add @octane-xplat/thinking-orbs
```

```tsx
import { ThinkingOrb } from '@octane-xplat/thinking-orbs'

export function SearchIndicator() {
  return <ThinkingOrb state="searching" size={20} accessibilityLabel="Searching messages" />
}
```

Change `state` as the work changes. The available states are `working`,
`searching`, `solving`, `listening`, `connecting`, `weaving`, `composing`,
`breathing`, and `shaping`. Each has its own motion and default accessible
label. The orb follows the app's light or dark scheme by default and shows a
still frame when the platform reports reduced motion.

```tsx
import { ThinkingOrb } from '@octane-xplat/thinking-orbs'

export function AgentIndicator({ composing }: { composing: boolean }) {
  return <ThinkingOrb state={composing ? 'composing' : 'working'} />
}
```

Set `paused` to hold the current frame or `speed` to adjust playback. Set
`theme` explicitly when the surface behind the orb has a different theme
from the app.

```tsx
import { ThinkingOrb } from '@octane-xplat/thinking-orbs'

export function DarkPreview({ paused }: { paused: boolean }) {
  return <ThinkingOrb theme="dark" state="connecting" speed={0.75} paused={paused} />
}
```

The component uses [Canvas2D](package-canvas.md#draw-a-frame-of-circles-and-lines)
on web, iOS, Android, AppKit, native Linux GTK, and WinUI. Desktop app setup
and support are described in [Choose your targets](../start/spec.md#choose-your-targets).

[Generated API reference](https://octane-xplat.goddardai.org/api-thinking-orbs).
