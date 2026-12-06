### Inspect a layout difference by logical ID

Use experimental `inspectLayout` on web and macOS to read resolved style and layout geometry, then inspect text or clipping state for the same element in a development fixture.

```ts
import { inspectLayout } from '@octane-xplat/platform/layout-testing'

const reading = await inspectLayout(surface, {
  ...fixture,
  surfaceId: 'workspace',
  targets: { status: statusSelector },
  properties: ['padding-left', 'font-size'],
  include: ['text'],
})
```

[Layout inspection](https://octane-xplat.goddardai.org/package-platform#inspect-a-layout-difference)
