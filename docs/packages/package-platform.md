# @octane-xplat/platform

> Save the user's work, share content, attach photos, and handle device
> permissions through shared TypeScript services.
>
> Status: `0.x` — the API surface is still moving.

```sh
bun add @octane-xplat/platform octane
```

`octane` is a required peer; the `@nativescript/*` peers are optional and
only needed for native targets.

```ts
import { storage, permissions } from '@octane-xplat/platform'

storage.setString('has-seen-welcome', 'true')
const seen = storage.getString('has-seen-welcome')
const handoffConfirmed = storage.flush() // false on native Windows

const result = await permissions.requestPermissions('camera')
```

Request `flush()` when saving work and handle a false result or exception.
Automatic lifecycle flushing is best effort; host handoff does not guarantee
survival of every process or power failure. On experimental AppKit, missing
mutation hooks retain session-only changes and make flush return false.
Native Windows preserves string preferences but flush returns false: its host
exposes no blocking commit confirmation.
Native restart/lifecycle and installed-app qualification remain pending. See
[AppKit settings](../platform/platform-services.md#appkit-settings).

```ts
import { storage } from '@octane-xplat/platform'

export function saveDraft(text: string): boolean {
  try {
    storage.setString('draft', text)
    return storage.flush()
  } catch {
    return false
  }
}
```

For a reading or presentation screen, own display-sleep prevention with
`useKeepAwake()` and unmount the owner when it ends. Native AppKit checks both
activity methods, retains token ownership for cleanup and keeps the request
stable when hook options change. Physical sleep/bridge and installed-app
qualification remain pending. See [keep a screen awake](../platform/keep-awake.md).

```tsx
import { useKeepAwake } from '@octane-xplat/platform'
import { Text } from '@octane-xplat/ui'

export function ReadingScreen() {
  useKeepAwake()
  return <Text>Reading</Text>
}
```

For AppKit locale metadata, root and direct imports share a module-load snapshot.
`Intl.Locale` separates language/region while keeping script/extension subtags in
the full tag. Missing/invalid Intl falls back to English with no region. This
is not a live preferred-language list; device model/version discovery and native
qualification remain open. See [AppKit metadata](../platform/platform-services.md#read-appkit-locale-and-device-metadata).

```ts
import { locale, device } from '@octane-xplat/platform'

const initialLanguage = locale.language
const region = locale.region
const platform = device.os
```

On experimental AppKit, `openSettings` opens the installed System Settings
application without choosing a pane. Check availability before an explicit
user action; acceptance does not confirm presentation or a permission change.
Actual AppKit presentation and packaged behavior remain unqualified. See
[opening settings](../platform/platform-services.md#open-settings).

```ts
import { openSettings } from '@octane-xplat/platform'

if (openSettings.supported && await openSettings.isAvailable()) {
  const accepted = openSettings.open()
  console.log(accepted)
}
```

On AppKit, both system-bar methods are explicitly unsupported: they warn and
return void without changing window or menu chrome. Root and direct imports
share the same AppKit leaf, avoiding mobile Color helpers; installed/native
startup qualification remains open. See [system bars on AppKit](../platform/platform-services.md#system-bars-on-appkit).

```ts
import { systemBars } from '@octane-xplat/platform/system-bars'

systemBars.setStatusBarStyle('light') // Unsupported on AppKit.
systemBars.setColor('#171717') // Does not tint AppKit chrome.
```

Ask your agent for the user outcome and the fallback: “Attach a photo to a
trip item and explain when capture is unavailable.” Services cover storage,
permissions, deep links, and more. Services that need a NativeScript
plugin ship as `@octane-xplat/*` leaf packages (share, files, media,
biometrics, geolocation, notifications, secure-storage, haptics). Most documented
implementations cover web and iOS/Android; experimental desktop support varies
by service. Shared names do not imply identical availability or responses.
The full capability map lives in the docs:

- [Using device features](https://octane-xplat.goddardai.org/platform-services) — guide
- [Known limits](https://octane-xplat.goddardai.org/known-limits) — availability and platform differences
- [AppKit window and activity state](../platform/platform-services.md#read-appkit-window-and-activity-state)

For agents: [llms.txt](https://octane-xplat.goddardai.org/llms.txt) indexes the docs; `llms-full.txt` inlines every guide.

Rules for consumers:

- Import from the package (`'@octane-xplat/platform'` or a submodule like
  `'@octane-xplat/platform/storage'`) — never a leaf impl file.
- Check optional capabilities' `supported` flag and permission/result states;
  operations can still fail and need error handling.
- This package provides services. Screen components and OS widgets live in [`@octane-xplat/ui`](https://octane-xplat.goddardai.org/primitives).

[Generated API reference](https://octane-xplat.goddardai.org/api-platform).

## Screen readiness

Use [readiness scopes](../app/readiness.md) to observe screen-owned loading and failures in every build mode. Shared queries join automatically; custom work reports state through context.

```tsx
import { ReadinessScope } from '@octane-xplat/platform/readiness'

export function PreviewPanel(props: { children?: unknown }) {
  return <ReadinessScope label="Preview">{props.children}</ReadinessScope>
}
```

## Measure and compare web and macOS layouts

Use the same measurement call inside a running browser page or native macOS app. Wait for the screen and its fonts to load first. Use a mounted DOM element as the web root and the app mount's `contentView` on macOS. Each target name points to a CSS selector on web or a rendered View `id` on macOS.

```ts
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'

export function measureComposer(root: unknown, target: 'web' | 'macos', revision: string, build: string) {
  return measureLayout(createLayoutSurface(root), {
    scenario: 'workspace.empty',
    checkpoint: 'initial',
    fixture: 'empty-workspace-light-v1',
    source: { revision, build },
    contentSize: { width: 1100, height: 760 },
    targets: { composer: target === 'web' ? '#composer' : 'composer' },
    facets: ['frame'],
  })
}
```

The `frame` coordinates start at the top-left of the measurement root. On web, `frame` uses `getBoundingClientRect()` to read the element's border box in CSS pixels. On macOS, it reads the alignment rectangle in AppKit points. This is the box that layout assigns to the control, excluding optical insets around labels and fields. A scrollable text control reports the size of the control itself, even when its text extends past the visible area. Frame measurements produce no images.

Save each result as JSON and compare the files from your test script. Regenerate macOS snapshots taken before the alignment rectangle fix when comparing frame geometry. This example allows a difference of up to one logical unit in each position and size measurement. The comparison reports `incomplete` when a required measurement is missing or the content sizes differ.

```ts
import { compareLayout } from '@octane-xplat/platform/layout-comparison'

export function checkComposer(web: unknown, macos: unknown) {
  return compareLayout(web, macos, { composer: { frame: { tolerance: 1 } } })
}
```

## Inspect a layout difference

Use experimental `inspectLayout` after your dev fixture has mounted and
loaded its fonts. Start with one logical ID and the property you want to
check. This example returns the effective left padding and, on AppKit when
the subject has a readable Mason leaf binding, the padding on that binding.

```ts
import { createLayoutSurface, inspectLayout } from '@octane-xplat/platform/layout-testing'

export async function inspectStatus(root: unknown, target: 'web' | 'macos', revision: string) {
  const inspection = await inspectLayout(createLayoutSurface(root), {
    surfaceId: 'workspace',
    scenario: 'workspace.toolbar',
    checkpoint: 'initial',
    fixture: 'toolbar-light',
    source: { revision, build: revision },
    contentSize: { width: 390, height: 620 },
    targets: { status: target === 'web' ? '#status-text' : 'status-text' },
    properties: ['padding-left', 'font-size'],
    include: ['text', 'surface'],
    snapshotFacets: ['frame'],
  })

  return {
    padding: inspection.nodes.status?.resolved['padding-left'],
    masonInput: inspection.nodes.status?.applied?.['padding-left'],
    snapshot: inspection.layoutSnapshot,
    issues: inspection.issues,
  }
}
```

An observed reading names its producer. An unavailable reading gives a reason.
On macOS, text evidence can include the attributed font and kern. Surface
evidence can include the generated panel and any ancestor clipping layers.
On web, text evidence includes DOM Range boxes. To identify the face Chromium
actually chose, read font usage separately from your Playwright CDP session.
An observed AppKit layer records its model state, including the fill, border,
radius, and clip flags. Keep a portal outside the bound root under its own
surface ID. [Numeric probe](../../examples/probes/layout-inspection.tsrx)
