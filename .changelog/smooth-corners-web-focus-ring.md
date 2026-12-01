### Add a smooth keyboard focus ring on web

Enable the ring on `SmoothCorners` around a single control that fills the panel. Style its color, thickness, and offset with the focus outline CSS tokens. The ring stays outside the content clip.

```tsx
import { Button, SmoothCorners } from '@octane-xplat/ui'

export function SavePill() {
  return (
    <SmoothCorners corners={1000} web={{ focusRing: true }} style={{ width: 160, height: 44 }}>
      <Button label="Save" style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }} />
    </SmoothCorners>
  )
}
```

See [smooth keyboard focus rings](https://octane-xplat.goddardai.org/package-smooth-corners#add-a-smooth-keyboard-focus-ring-on-web).
