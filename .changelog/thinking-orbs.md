### Show agent activity with ThinkingOrb

Use `ThinkingOrb` to show when an agent is searching, composing, or working. It follows your app theme and the system’s reduced-motion preference.

```tsx
import { ThinkingOrb } from '@octane-xplat/thinking-orbs'

<ThinkingOrb state="searching" size={20} />
```

For custom artwork, `Canvas2D` draws frames of circles and lines through the same API on browser and native targets. See [ThinkingOrb](https://octane-xplat.goddardai.org/package-thinking-orbs) and [Canvas2D](https://octane-xplat.goddardai.org/package-canvas#draw-a-frame-of-circles-and-lines).
