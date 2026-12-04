### Compare layouts on web and macOS

Measure the same screen on web and macOS and compare its positions, sizes, and selected text and font values. Save the measurements as JSON to compare an existing web build with later Mac builds.

```ts
import { compareLayout } from '@octane-xplat/platform/layout-comparison'

export function checkComposer(web: unknown, macos: unknown) {
  return compareLayout(web, macos, { composer: { frame: { tolerance: 1 } } })
}
```

[Layout verification guide](https://octane-xplat.goddardai.org/package-platform#measure-and-compare-web-and-macos-layouts)
