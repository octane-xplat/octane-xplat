### Apply light and dark theme preferences on macOS

`setThemePreference('light')` and `setThemePreference('dark')` now update the AppKit appearance and the default theme colors, including while the app is inactive. Use `'system'` to return to the Mac's current appearance.

```ts
import { setThemePreference } from '@octane-xplat/ui'

setThemePreference('light')
```

[App-wide macOS appearance](https://octane-xplat.goddardai.org/styling#app-wide-macos-appearance)
