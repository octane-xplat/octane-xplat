# AppKit verification scope

Absolute and grid panel placement has a maintained nonvisual AppKit regression.
It checks a 268×773pt panel with full-width rows and a 693pt growing scroll view,
then repeats solver passes and resizes without shrinking or repositioning the
host window. This qualifies the fixture's geometry on Apple Silicon macOS;
it does not establish OS input, visual parity, or every grid configuration.
Run the focused check from the repository root:

```sh
bun run --filter @octane-xplat/macos test:layout-placement
```

## Layout-testing frames

The platform package's `frame` facet measures the alignment rectangle of the
matched AppKit view in top-left root coordinates. Convert from the view's
superview because AppKit returns the alignment rectangle in that coordinate
space. Core assigns that rectangle and expands it to the physical view frame
when a control has optical insets. For scrollable text controls, measure the
scroll view's layout box and read the value from its editor.

The [shared layout-frame probe](../../examples/probes/layout-frame.tsrx) checks
nested content and full-width RichText at two widths, plus a text area with a
document taller than its viewport. Run it on Chromium and background AppKit:

```sh
OCTANE_MACOS_BACKGROUND=1 goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"Check layout frame parity"}' -- bun run probe run examples/probes/layout-frame.tsrx --targets web,macos --content-size 1100x760 --deps @octane-xplat/platform
```

For native geometry debugging, the probe context's `inspect(id)` exposes the
AppKit frame and alignment rectangle in the parent's coordinates and the
converted physical bounds as `rootFrame`.

## Sticky flex mounts during window resize

The background fixture uses `runMacOSApp` and its synchronous resize
notification path. It compares the toolbar and action frames at a settled
390 × 760 viewport, when a child mounts just before or just after a resize in
the same turn, and when it mounts 40 ms after resize. It checks that the app
stays inactive and each timing produces the settled geometry.

```sh
goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"Check AppKit sticky flex resize"}' -- bun run turbo run test:layout:sticky-resize --filter=@octane-xplat/macos
```

## Percentage widths in content lists

On AppKit, direct `ListItem` children take part in the `List` flex layout.
The item hosts its marker and divider decoration so its percentage sizes
resolve against the list's content width. An intrinsic wrapper around a
`ListItem` would make the percentage depend on the row's natural width.
Scoped templates such as `@for` render into the list without a row wrapper.
Use ordinary `ListItem` siblings or a JavaScript array of items when the list
needs to attach native markers per row. The renderer cannot enumerate the
items inside an opaque template through the children API.

The list geometry case checks the width cap and end gutter, then compares
bubble wrapping with an equivalent point cap. It uses a vertical
`ScrollableArea` at two widths and runs on background AppKit and Chromium.

```sh
OCTANE_MACOS_BACKGROUND=1 goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"Verify percentage list widths"}' -- bun run probe run packages/ui/tests/fixtures/page-layout/list-percentage-width.tsrx --targets macos,web --content-size 380x550
```

## Intrinsic image layout

The [image layout probe](../../examples/probes/image-layout.tsrx) measures local
PNG images, the columns that contain them, and the caption slots below them.
It checks the same dimensions in Chromium and background AppKit, including
percentage width caps, point height caps, and intrinsic and explicit sizes.

```sh
OCTANE_MACOS_BACKGROUND=1 goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"Check image layout parity"}' -- bun run probe run examples/probes/image-layout.tsrx --targets web,macos --content-size 1100x760 --no-utilities --deps @octane-xplat/platform
```

## Progress bar colors

The ProgressBar fixture checks colors on AppKit layers and in Chromium's
computed styles. It checks all five built-in variants in light and dark, then
removes a shared stylesheet override from a mounted bar and checks that its
defaults return. It also reads the accessible name, role, and numeric range
programmatically and measures the determinate track and fill.

```sh
OCTANE_MACOS_BACKGROUND=1 goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"Check ProgressBar colors"}' -- bun run probe run packages/ui/tests/fixtures/progress-bar-theming/check.tsrx --targets web,macos --deps @octane-xplat/platform --no-utilities --content-size 390x760
```

## List marker colors

The [List fixture](../../packages/ui/tests/fixtures/list-marker-theming/check.tsrx)
reads the disc fill and circle border from backing layers, and the decimal
marker color from its native label. It checks default and
custom colors in light and dark, plus the browser's computed marker styles.
AppKit uses the chrome's scheme-specific `--color-text` when the list has no
`--color-text-primary` override. NativeScript Core 9.1.4 rejects `CanvasText`
in its color parser. The browser uses that system color as its fallback.

```sh
OCTANE_MACOS_BACKGROUND=1 goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"Check List marker colors"}' -- bun run probe run packages/ui/tests/fixtures/list-marker-theming/check.tsrx --targets macos,web --deps @octane-xplat/platform --no-utilities --content-size 420x360
```

## Animation scheduling

The nonvisual native fixture exercises the real display-link bridge and shared
queue, main-thread delivery, matching monotonic clock epochs, same-frame batches,
nested requests, cancellation, imperative interpolation, CSS completion and
retirement, plus native stop/idle/restart. The fixture inspects values only.
Queue error isolation and failed-start recovery have separate controlled-driver
unit coverage. This does not establish physical input, visual smoothness,
multi-display migration, sleep/wake, or macOS 13.5 runtime behavior.

```sh
goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"AppKit animation runtime"}' -- bun run turbo run test:animation-runtime --filter=@octane-xplat/macos-appkit
```

## Plain text letter spacing

The Xplat AppKit provider for NativeScript Core 9.1.4 previously wrote plain
text through `stringValue` without a native `letterSpacing` setter. Plain
labels and single-line fields now apply numeric spacing in points through
`NSKern`. Core formatted text and the JSX run composer retain ownership of
their attributed text.

[AppKit validates an active cell before reading its value](https://developer.apple.com/documentation/appkit/nscontrol/attributedstringvalue).
Keep the plain field's cell and live editor in sync without assigning the
control's attributed value during a style update. That assignment ends
editing. Cell writes can reenter validation, so the native field guards its
spacing update. The editor updates the attributes on its existing text and
typing attributes, preserving the text and selection.

The [background probe](../../packages/macos-appkit/test/fixtures/plain-letter-spacing.macos.tsrx)
checks native attributes, style updates and clears, rich-run precedence,
and programmatic text replacement, focus and selection.

## Packed consumers and overlays

The background Popover geometry regression opens a shrink-wrapped
ScrollableArea with wrapping text and a fixed footer. It measures the viewport,
document, and panel after appearance changes, window resizes, portal remounts,
and content changes. The layer remeasures after its own content layout commits
because the initial fit can precede the scroll document's final wrapping width.

```sh
bun run turbo run test:popover:macos --filter=@octane-xplat/ui
```

The Button accessibility probe compares the bridged getter with a direct
Objective-C invocation of the enabled selector on mounted public Buttons.
It reverses the disabled states under a plain View and validates the same
Save button across URL edits inside a Dialog. It also checks the AppKit
expanded selector across opening and clearing the state of public Pressables.

```sh
OCTANE_MACOS_BACKGROUND=1 goddard-agent resource run --json '{"resources":{"native_builds":1},"purpose":"Check Button accessibility state"}' -- bun run probe run packages/ui/tests/fixtures/button-accessibility.macos.tsrx --target macos --deps @octane-xplat/platform --content-size 640x480
```

The background Dialog geometry regression checks that a centered 480-point
panel fits its laid-out document up to `maxHeight`. It also checks the
document width and top edge as content grows and shrinks inside the portal.
A top-right dialog case measures the first label in window coordinates and
checks the scroll offset through resizing, including a percentage height cap.
The custom surface cases inspect native panel paint, backdrop, accessibility,
focus restoration, and scroll bounds in both appearances while AppKit is inactive.

```sh
bun run turbo run test:dialog:macos --filter=@octane-xplat/ui
```

The renderer's assembly tests load the actual public entry with stand-ins only
at the native boundary. They cover constructor/static-import reentry, required
class and bridge failures, optional capability absence, diagnostics and repeat
imports/activation. These qualify composition readiness and failure policy;
native registration and compiler portal execution require the packed host below.

`@octane-xplat/macos-appkit` has independent packed-consumer coverage for
system fonts, rendering updates, and the CLI's AppKit packaging contract. This
coverage does not establish OS input delivery or general UI-package parity.
The consumer imports the public model types through the declaration entry and
preserves their open extension contract. Compiler tab/list wrappers execute in
the packed host; their exports and prop transport also require source review.

The packed `Paint.macos.tsx`/`paint-lifecycle.ts` fixture checks percentage and
point translations after native layout, percentage radii, per-corner/banded
border hosts, outset/inset shadow layers, layered image/gradient backgrounds,
outline bounds expansion after resize, projection radius compensation, style
removal and retirement. Repeated updates retain one layer host per feature;
posting a native frame notification after retirement cannot recreate paint.
These are native geometry and resource-lifetime assertions, not visual parity.
Observer acquisition/reentry/failing-release balances use the production
coordinator with native-boundary stand-ins; this is not a global native observer
inventory or whole-process leak-freedom check.

Motion's macOS runtime fixture inspects the active outset sibling rather than
the inactive backing-layer shadow. It checks matching projection transforms,
projected box geometry and blur at initial/intermediate samples, restoration,
resize, style removal and inert frame delivery after retirement. These are
native layer-state assertions, not pixel or physical-input evidence.

```sh
bun run turbo run test:macos-runtime --filter=@octane-xplat/motion
```

The packed action-ownership fixture checks real button tag/handler replacement,
native-disabled controls, complete removal of button text/enabled/label/handler
props without changing its native tag, a programmatically delivered native click selector,
text submission/readonly suppression, AX-only semantic views, AX press and
increment/decrement, readonly/disabled adjustment suppression, distinct native
custom actions for same-named folded links, and held callbacks after retirement.
The host exposes overridden AX getter properties as JS methods; the fixture
invokes callable getters with their receiver. Its span and adjustment props use
the existing private transport used by UI wrappers, not a new public JSX API.
Shared-view replacement, old-recognizer suppression, release failures and IME
coordination use production constructors with native-boundary stand-ins.
These checks establish programmatic native dispatch and lifetime behavior, not
physical input, an IME journey, VoiceOver or whole-process leak freedom. Native
AX custom-action objects remain process-retained for the documented bridge
finalizer workaround while their retired JS feature closures are cleared.

The packed contentview fixture checks single-child replacement, intrinsic and
explicit sizing, alignment updates/removal, ref cleanup, nested-child detachment
and inert frame delivery after retirement. These are native geometry/lifetime
assertions. Exact adapter phase order, registration replacement, partial
construction, reentrant observer acquisition and release failures use production
constructors with native-boundary stand-ins; they do not establish failing OS
setter/release behavior.

The packed hosted-surface fixture checks decoded/cleared native images,
animated-image prop removal, two-to-one pager host replacement, web navigation
delegate retirement, native video KVO selector delivery and player detachment.
It replaces a public plugin registration while its node is live and verifies
that retirement uses the acquired registration. Held native callbacks after
retirement must be inert. These are programmatic native state and lifecycle
checks; they do not establish media playback, physical input, network loading,
VoiceOver or whole-process leak freedom. Partial setup, reentrant acquisition,
failing releases and timer suppression additionally use production constructors
with native-boundary stand-ins.

The packed root-directory fixture checks native main, retained-tab and
list-template roots, compiler tab portals, an external portal target, popup and
window-layer roots. It asserts inherited Menlo fonts, immediate visits to live
hosts, duplicate-host rejection, newest-debug-root fallback, host reuse and
retirement. A setup failure is injected through the host boundary in the real
runtime; this is not a failing OS-release test. Retained-root HMR separately
checks debug identity and old-root retirement after host reuse. Process observer
installation counts and failing observation cleanup use production constructors
with native-boundary stand-ins, not a native observer inventory.

The separate picker-bridge fixture attaches date and time modes to real native
controls, updates their selection, invokes their native action selector and
retires the attachment. Held delivery after retirement is inert. This qualifies
the bridge's object-handle admission and programmatic attachment lifecycle; it
does not establish physical picker interaction or the public date-input journey.

```sh
bun run turbo run test:packed --filter=@octane-xplat/macos-appkit
```

The packed renderer's `Dock.macos.tsx` fixture checks CSS absolute edge
placement, percentages, resizing, keyed identity, and subtree cleanup. Its
siblings share the containing block; they do not consume space sequentially
like the removed native DockLayout. The fill view pins all four edges
explicitly. This fixture must not be reported as sequential docking coverage.

```sh
bun run turbo run test:packed --filter=@octane-xplat/macos-appkit
```

AppKit layout uses points for numeric lengths, native measurements, and CSS
grid tracks. Keep Mason's CSS parsing scale at 1; a Retina backing scale
would otherwise double only the track lengths. The packed wrap fixture checks
80-point columns and 30-point rows, including resize and style removal.
Logical proxies forward CSS placement before ancestor layout runs; child-authored
styles take precedence, and reparenting restores the child's own style.
Mason frame notifications recompute placement without invalidating intrinsic
size. Content mutations still invalidate it. This prevents an AppKit constraint
feedback loop that grew the tab fixture's window to 44,793 points; the packed
tab regression checks that reorder retains the host window's height.

```tsx
/** @jsxImportSource @octane-xplat/jsx */
export function FixedCells() {
  return <masonview style={{ display: 'grid', gridTemplateColumns: '80px 80px', gridAutoRows: '30px' }}>
    <label text="One" />
    <proxyviewcontainer style={{ gridColumn: '2' }}>
      <label text="Two" />
    </proxyviewcontainer>
  </masonview>
}
```

Shared AppKit dialogs, alert dialogs, bottom sheets, lightboxes, and toast
stacks have dedicated presentation and cleanup. The maintained native-state
tests and bounded packed overlay consumer cover JSX and
imperative declarations in Bundler and NodeNext modes. Those checks cover
source, handler dispatch, and declarations; they do not establish physical OS
input or VoiceOver behavior. Lightbox video playback, double-click zoom, and
touch swipe navigation remain unavailable on macOS; see
[shared presentations](../../docs/app/primitives.md#macos-shared-presentations).

The normal UI AppKit packed check builds the full macOS barrel and compares
runtime values with declarations in Bundler and NodeNext modes. The focused
export audit also compares the source barrel's explicit values with the
emitted declaration surface and bundles the AppKit `Theme` leaf independently.
These are source and build checks; they do not establish physical OS input or
nested-theme color parity.

```sh
bun run turbo run test:macos-exports --filter=@octane-xplat/ui --concurrency=1
bun run turbo run test:macos --filter=@octane-xplat/ui --concurrency=1
```

Patched Octane 0.14.0 rejects JSX inside data-returning hooks with
`unsupported module declaration requires universal plan lowering`. The five
table hooks for numbering, expansion, grouping, status and trees keep their
JSX in named components and return `tableSlot` descriptors, which the Table
leaves render through `TableSlot`. The AppKit barrel build passes with this
workaround; the maintained
`tests/table-universal.test.mts` checks all five hooks with HMR on and off.
The packed consumer also uses the current `Table data` and column-level
`renderCell` contract. These are compiler, build and declaration checks.
Remove the authoring restriction only after an Octane upgrade passes equivalent
nested-JSX probes. The [routing contract notes](notes/routing-contract.md)
record the related Octane 0.11.0 limitation.

The isolated AppKit overlay fixture passes its overlay assertions
(`bun run --filter @octane-xplat/macos test:overlays`); that qualifies handler dispatch
and native state, not physical OS input. Its window precondition requires key
status only when the app can activate: a locked console
(`CGSSessionScreenIsLocked`, `loginwindow` frontmost) refuses every activation
request, so key/main stay nil for any process and ordered-in visibility is the
strongest available evidence. Imperative surfaces attach through the
`keyWindow ?? mainWindow ?? windows.firstObject` fallback. See the
[renderer setup and verification boundary](../../docs/packages/package-macos-appkit.md).

The broader `@octane-xplat/ui` native suite is a separate gate. Renderer packed
evidence does not qualify that suite or turn failing dependent typechecks into
passes. Use current run evidence from Silo rather than historical suite totals.
