# CSS support notes

> Contributor observations. For current app guidance, see
> [CSS compatibility by renderer](../../../docs/app/styling.md#css-compatibility-by-renderer).
> Statuses: ✅ both · ⚠️ divergent ·
> ❌ native-missing (use a primitive/facade instead) · ? unverified (lab).
> Sources: ns-css-* skills + driver source; verify per row during prototype.

## Authored layout uses Mason

Shared native components use Mason; its registered CSS properties include
`display`, flex/grid tracks and gaps, `flex-basis`, `position` and overflow.
Registration proves that a declaration is delivered, not that every value has
browser-equivalent geometry. Neutral wrappers select block flow through their
structural classes. Use named layouts or explicitly select flex/grid for
arranged children; see [layout defaults](../architecture.md#layout-defaults).

```css
.actions { display: flex; flex-direction: row; gap: 8px; }
```

Mobile app migration feedback reports that Mason gaps and auto margins work
with text children, including margin shorthand. The
[CLI layer test](../../../packages/cli/test/css-layers.test.mts)
checks stylesheet output. The [AppKit style tests](../../../packages/macos-appkit/test/mason-style.test.ts)
check the gap and margin values sent to Mason, and the
[cascade tests](../../../packages/css-engine/test/css-cascade.test.ts) exercise
rule ordering. These tests leave native geometry unverified.

Card padding props use explicit edge values on native leaves. With pinned
NativeScript core 9.1.3 and Mason Core 1.0.0-beta.8, an inline `padding: 0`
shorthand can leave class-derived 15-point edges active: the iOS neutral-card
fixture measured 210-point children inside a 240-point card. Forwarding the
four explicit zero edges restores the 240-point content width. The Windows
card leaf already uses this delivery pattern. This is a scoped component
workaround, not a claim that every shorthand/reset combination is qualified.
The maintained [content fixture](../../../packages/ui/tests/fixtures/page-layout/neutral-containers.tsrx)
protects the observable sizing; do not change its expectation to preserve an inset.

```ts
const padding = {
  paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0,
}
```

## Legacy core layout observations

The table below records earlier measurements of NativeScript's imperative
FlexboxLayout/GridLayout hosts. It does not describe authored Mason layout;
do not use its missing-property rows to reject Mason CSS or add new legacy JSX.


| Property                                | NS                     | Web                          | Notes                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------- | ---------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| flexbox (direction/justify/align/wrap)  | ✅ FlexboxLayout       | ✅                           | `gap` works on FlexboxLayout only                                                                                                                                                                                                                                                                                                                                  |
| `flex-grow` child min-size              | ⚠️ min-content         | ⚠️ min-content (same)        | identical on both engines — `min-w-0`/`min-h-0` + `shrink` utils guard (lab: web+ios 2026-09-25)                                                                                                                                                                                                                                                                   |
| `flex-shrink` default                   | ⚠️ 1, **no min floor** | ✅ 1, min-content floor      | NS clamps shrinking children at `effectiveMinHeight/Width` (default 0), not min-content — an overflowing column crushes them to 0. Normalized away: tokens.css ships `* { flex-shrink: 0 }` (RN/Yoga semantics); shrinkable regions opt in via `flex-1`/`shrink` + `min-h-0`. (lab: ios 2026-09-26)                                                                |
| `flex-shrink` on the row axis           | ⚠️ **partially inert** | ✅                           | iOS runs the shrink pass only under EXACTLY-measured containers (AT_MOST rows size the line to content), and a shrunk child re-measures but its frame keeps natural width (observable via taller wrap, not position). Treat `shrink`/`flex-1` opt-ins as scroller-region sizing, not row truncation. (lab: ios 2026-09-26)                                         |
| `align-items: stretch` vs explicit size | ⚠️ **stretch wins**    | ✅ explicit size wins        | In a column container, web stretch only sizes children without an explicit width; NS's `_stretchViewHorizontally` re-measures EVERY child to the full cross-axis — an explicit `w-48`/`width:N` is silently clobbered. Give fixed-width children a non-stretching host (`align-items: flex-start`) or set `alignSelf` per child. (lab: ios parity lane 2026-09-26) |
| `margin-*: auto`                        | ❌ ignored             | ✅                           | → `Spacer` / `justify-content` (lab: 2026-09-25)                                                                                                                                                                                                                                                                                                                   |
| `flex-basis`                            | ❌                     | ✅                           | use `width:0` + `min-w-0` for basis-0 (row axis)                                                                                                                                                                                                                                                                                                                   |
| grid via `rows`/`columns` spec          | ✅ GridLayout          | ✅ via spec→template mapping | no `gap` on GridLayout; child `row`/`col` attach                                                                                                                                                                                                                                                                                                                   |
| `position: absolute`                    | ❌                     | ✅                           | → `Absolute` primitive / `absolutelayout`                                                                                                                                                                                                                                                                                                                          |
| `display: none`                         | ❌                     | ✅                           | → `visibility: collapse`                                                                                                                                                                                                                                                                                                                                           |
| `visibility`                            | ✅ hidden/collapse     | ✅                           | `collapse` removes from layout                                                                                                                                                                                                                                                                                                                                     |
| `zIndex`                                | ✅                     | ✅                           | NS 9 `zIndexProperty` → iOS `layer.zPosition` verified on sim; Android `setZIndex` desk-source. Unset reads `undefined` (lab: ios-sim 2026-09-25)                                                                                                                                                                                                                  |
| `overflow`                              | ⚠️                     | ✅                           | verify per-axis + hidden semantics                                                                                                                                                                                                                                                                                                                                 |
| `%` sizing                              | ⚠️                     | ✅                           | measures differently — prefer flex/tokens                                                                                                                                                                                                                                                                                                                          |

## Box/paint

| Property                              | NS     | Web | Notes                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------- | ------ | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `margin`/`padding` (+ sides)          | ✅     | ✅  | px → dip rewritten by the preset's css transform (see below)                                                                                                                                                                                                                                                                                                                          |
| `border-*` (width/color/radius/style) | ✅     | ✅  |                                                                                                                                                                                                                                                                                                                                                                                       |
| `corner-shape: squircle`              | ⚠️ iOS | ⚠️  | Default corner treatment on the `--radius-*` scale (decision #38). iOS: uniform radii → `cornerCurve` (9.1 ships it), non-uniform → patched superellipse paths. Android ignores; web = Chrome ≥139, other browsers degrade to round. Exact cross-target match + caller-controlled smoothing → `SmoothCorners` from `@octane-xplat/ui` (decision #88, [design](../../design/smooth-corners.md)) |
| `background-color`/image/gradient     | ✅     | ✅  |                                                                                                                                                                                                                                                                                                                                                                                       |
| `box-shadow`                          | ✅     | ✅  | Renders on both platforms. NS views: iOS draws a sibling `outerShadowContainerLayer` that also tracks `translateX`/`view.animate`/`layout`/`zIndex`; Android draws a `BoxShadowDrawable` background. Mason views: iOS `MasonShadowLayer` re-syncs **only on `layoutSubviews`** — transform-only moves (`translateX`, `view.animate`) leave it behind; move by layout (position/frame) or transform an ancestor. NS iOS draws `inset` shadows as outset; Mason iOS and Android honor `inset`                                                                                                                                                                                                                                                                                  |
| `opacity`                             | ✅     | ✅  | animatable                                                                                                                                                                                                                                                                                                                                                                            |

## Typography

| Property                                          | NS                               | Web          | Notes                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------- | -------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `color`, `font-size`, `font-weight`, `font-style` | ✅                               | ✅           |                                                                                                                                                                                                                                                                                                                                     |
| `font-family`                                     | ⚠️                               | ✅           | registered-name mapping per platform                                                                                                                                                                                                                                                                                                |
| `text-align`, `text-decoration`, `text-transform` | ✅                               | ✅           |                                                                                                                                                                                                                                                                                                                                     |
| `line-height`                                     | ⚠️ **additive gap**              | ✅ total box | additive spacing only — does NOT grow single-line Label height (lab: 2026-09-25). Inline `style={{lineHeight: N}}` — number → `Npx` via `normStyle` (octane keeps React's unitless list; RN semantics is absolute)                                                                                                                  |
| `letter-spacing`                                  | ⚠️                               | ✅           | iOS vs Android differ; verify                                                                                                                                                                                                                                                                                                       |
| `vertical-align`                                  | ✅ (this name, not `-alignment`) | ✅           | exact spelling — silent drop otherwise                                                                                                                                                                                                                                                                                              |
| `white-space`/`text-overflow`/`numberOfLines`     | ⚠️                               | ✅           | `Text` leaf normalizes: wraps by default (`whiteSpace='normal'`, `maxLines=0` = unlimited); `ellipsize`/`numberOfLines` props override. NS's default is single-line truncating — without the leaf fix a shared `<Text>` never wraps on iOS (lab: 2026-09-25). Raw `<label>` in unsuffixed native-default files still needs the prop |

## Interaction/state

| Feature                                  | NS               | Web                   | Notes                                             |
| ---------------------------------------- | ---------------- | --------------------- | ------------------------------------------------- |
| `:pressed`, `:hovered` pseudo            | ✅               | ✅ `:active`/`:hover` | class hooks exist both sides                      |
| `:not()` `:is()` `:where()`              | ✅               | ✅                    | `:where` = 0 specificity                          |
| attribute selectors                      | ✅ any view prop | ✅                    | bare `[attr]` matches nothing natively            |
| `>`/descendant combinators               | ✅               | ✅                    | sibling combinators unverified                    |
| `@media` (orientation/size/color-scheme) | ✅               | ✅                    | nestable; `matchMedia()` both                     |
| CSS vars `--x`, `var()`, `calc()`        | ✅               | ✅                    | root classes: `.ns-root/.ns-dark` ↔ `:root/.dark` |

## Animation

| Feature                      | NS                        | Web | Notes                                                                  |
| ---------------------------- | ------------------------- | --- | ---------------------------------------------------------------------- |
| `@keyframes` + `animation-*` | ✅ **12 props only**      | ✅  | opacity, translate/scale/rotate, w/h, bg-color, perspective, transform |
| `animation-fill-mode`        | ⚠️ needed for persistence | ✅  | values snap back without `forwards`                                    |
| `animation-direction`        | ⚠️ `reverse` only         | ✅  |                                                                        |
| `animation-play-state`       | ❌                        | ✅  |                                                                        |
| `transition`                 | ❌                        | ✅  | **use the JS facade / keyframe classes**                               |
| `spring` curve               | ⚠️ divergent              | n/a | UIKit spring vs BounceInterpolator — facade owns springs               |
| unitless `animation-delay`   | ⚠️ seconds                | ms  | always write units                                                     |

## Selector/authoring traps (native)

- Unknown property names / values drop **silently**, per-declaration — a rule
  can half-apply. Lint allowlist (`stylelint`-style) is the mitigation.
- Typo'd selector chain kills the whole rule silently.
- `className` swap can leave stale backgrounds → `''`-then-set workaround.
- `!important` support unverified — don't rely on it; use specificity/cascade.

## The preset's css transform (`native`)

The native Vite preset compiles [platform CSS](styling-notes.md#platform-css-compilation) before
converting units and warning about divergent declarations. The native transform
runs per module and also processes emitted CSS assets before NativeScript Vite
serializes them with `addTaggedAdditionalCSS`.

```ts
import { defineConfig } from 'vite'
import { native } from '@octane-xplat/cli/vite'

export default defineConfig(({ mode }) => native(mode))
```

1. **px → dip rewrite.** Shared stylesheets are authored in web px; NS reads
   `px` as _device_ pixels. `Npx` → `Ndip`. Inline `style` props were always
   dips and are untouched. (Absorbs text-coral's app-local `pxToDip` plugin.)
2. **Divergence warnings.** Once per file, loud `this.warn` on declarations
   NS can ignore or interpret differently, such as `position:fixed|sticky`,
   `float`, and `white-space:pre-wrap`. The auto-margin warning predates the
   Mason path and has its own [bug report](https://github.com/octane-xplat/octane-xplat/issues/322).
   `box-shadow` warns too: it *does* render, but on Mason
   elements the iOS shadow layer only re-syncs on layout, so transform-driven
   moves (`translateX`/`view.animate`) leave it behind — the message points at
   animating position or transforming an ancestor.

CSS `@import` is inlined after the per-file native unit conversion.
The PostCSS pass still filters platform blocks in imported files, and the
emitted-asset pass converts native units for builds. Import CSS from
JavaScript so each file gets the per-file conversion during development.
The native transform warns when a stylesheet uses `@import`.

```ts
import '@octane-xplat/ui/theme/tokens.css'
import './app.css'
```

## Author-time audit (`bun run check:css`)

`scripts/check-css.ts` runs as part of the repository CSS checks: it parses every shared
stylesheet (`packages/*/src/**/*.css`, `packages/create/template/src`) and
errors on any declaration whose property isn't in
`scripts/ns-css-registry.json` — the `cssName` list extracted from the
installed `@nativescript/core` and pinned Mason Core registrations
(`bun scripts/gen-css-registry.ts` to refresh after either dependency changes).
These registrations establish declaration support, not device geometry or
clipping parity. Dropped-but-intentional props (`grid-area`,
`border-style`, `user-select`, `-webkit-*`) live in the script's
`DROPPED_INTENTIONAL` map with a reason each. The audit filters platform blocks
for each native target before checking declarations.

```sh
bun run check:css
```

This audit catches typos and declarations NativeScript silently drops. The
parity lane measures differences in how native applies registered properties.
On 2026-09-26 it measured `translate(-50%,-50%)` as a −50 DIP view offset.
The NativeScript core patch preserves percentage translates and resolves each
axis against the view's own bounds. The patch has source review and still
needs app verification.

```css
/* Keep static styles in a class; use named layouts for arrangement. */
.notice {
  padding: 16px;
  color: #222;
}
```

## Safe-area environment functions (issue #48)

`env(safe-area-inset-*)` is not resolved by the native CSS converter. The
[consumer report](https://github.com/octane-xplat/octane-xplat/issues/48)
measured a zero contribution on iOS 27 (iPhone 18 Pro simulator), with
NativeScript core 9.1.3 and MasonKit beta.126; inline native insets restored
62pt of padding. This is reported consumer runtime evidence, not a new device
qualification. Android behavior has not been measured here.

The preset warns once per stylesheet in dev and emitted build assets, including
Bamboo output. Nested functions and fallbacks still warn. The safe-area and
toast rules in `tokens.css` use `@platform web`, so the compiler removes them
before native diagnostics. The build-time converter has no window or view
lifecycle from which to obtain changing insets.

```css
/* Warns in the native pipeline; stays available for browser evaluation. */
.chrome { padding-top: env(safe-area-inset-top, 0px); }
```

The maintained regression is `packages/cli/test/vite-safe-area-css.test.mts`.
It tests host-side conversion and diagnostics, not device layout. Remove this
warning only when the adopted native runtime resolves these functions against
live safe-area values and device tests establish the behavior.

### Runtime ownership (source verification, 2026-10-23)

The missing runtime support spans NativeScript and the Xplat MasonKit fork:

- NativeScript core 9.1.3 ([publish commit](https://github.com/NativeScript/NativeScript/blob/45b3b99afd89f19e799da84203aa19d673f7b20a/packages/core/ui/core/properties/index.ts)) recognizes
  `var(--...)` and `calc(...)` for expression evaluation; it has no safe-area
  environment substitution. Its `evaluateCssExpressions` path in
  [style-scope.ts](https://github.com/NativeScript/NativeScript/blob/45b3b99afd89f19e799da84203aa19d673f7b20a/packages/core/ui/styling/style-scope.ts)
  runs variable substitution followed by calculation.
- MasonKit beta.126 ([tag commit](https://github.com/octane-xplat/nativescript-mason/blob/623114b070896a21315fcff9a3a6349bdd091cc4/packages/nativescript-masonkit/style.ts))
  sends string padding through `lengthPercentageFromString` and
  `tokenToDevicePx`. Its math resolver handles `calc`, `min`, `max`, and
  `clamp`, not environment variables. An unresolved function reaches an
  explicit `return 0` before the padding value is written into the native
  style buffer. This locates the zero in the JavaScript style adapter, before
  native layout.
- That branch reports a `not-implemented` diagnostic, but
  [diagnostics.ts](https://github.com/octane-xplat/nativescript-mason/blob/623114b070896a21315fcff9a3a6349bdd091cc4/packages/nativescript-masonkit/diagnostics.ts)
  initializes reporting as disabled. It does not provide the requested build
  warning. The CLI warning remains necessary until resolution is supported.

There is no demonstrated platform blocker. A runtime implementation can live
in the Xplat MasonKit fork: substitute environment values before length/math
parsing, supply safe-area values for the correct window, and re-evaluate
dependent styles when those values change. It must cover nested math,
fallbacks, and shorthand expansion; a build-time numeric replacement cannot
provide this lifecycle. NativeScript-wide support would also benefit ordinary
core views, but is not a prerequisite for supporting Mason views in the fork.
These conclusions are source evidence, not a new simulator or device run.


### Core beta.1 automatic window binding (2026-10-23)

Core `1.0.0-beta.1` adds the runtime resolver and automatically binds loaded
Mason roots to their owning UIWindow/native Android root when a subtree first
uses `env()`. Window observers are shared and stop on unload. Android reads
system-bar/cutout types through its existing AndroidX dependency, excludes IME
and converts with that root's density; it does not replace other inset listeners.

```css
.chrome { padding-top: env(safe-area-inset-top, 0px); }
```

The earlier pinned-source conclusions remain correct for beta.0/full MasonKit.
The CLI inspects the installed core capability marker rather than requested
semver: capable core gets a native-layout-qualification warning; unsupported
engines retain the unresolved-value warning. No native device or simulator
run qualifies this new resolver. Ordinary NativeScript controls still need
inline `useSafeAreaInsets()` values. The core package README describes explicit
sources for custom presentation viewports.

### Mason core cutover (2026-10-23)

Engine selection was removed: iOS/Android always builds with core and the
`nativescript-masonkit` renderer imports alias to it unconditionally. Full and
legacy MasonKit pins are replaced by `xplat upgrade`, rejected by doctor, and
rejected by `native` and the probe runner. The Windows preview keeps full
MasonKit (core ships no Windows artifacts); `native` derives the engine
from platform alone — there is no installed-capability probe. Mobile builds
keep the headless-qualification `env()` warning; Windows keeps the
unresolved-value warning.

## Desktop renderer style normalization

`@octane-xplat/css-engine` is framework-internal; renderer adapters normalize an
inline declaration string before passing it to their host. Do not recommend its
unstable exports to app authors.

```ts
import { normalizeInlineStyle } from '@octane-xplat/css-engine'

const style = normalizeInlineStyle('opacity: 0.5')
console.log(style?.opacity)
```

CSS variable fallbacks preserve function arguments. A variable set to `initial`
uses the consuming declaration's fallback; a missing variable without a fallback
invalidates that value. Registered `@property` defaults need separate host support.

```css
.trip-card {
  --inset: initial;
  padding: var(--inset, 8px);
  color: var(--ink, rgb(17, 34, 51));
}
```

Vendored selector-engine provenance stays beside
[the engine source](../../../packages/css-engine/src/vendor/README.md).

### AppKit content measurement

Block content in an AppKit scroll document needs the viewport's measured
cross-axis width. `ScrollableArea.macos` and `VirtualList.macos` publish that
budget on their content hosts and update it on layout, rather than requiring
width repairs in callers. The generic Mason scroll-root available-size input
alone can leave an auto-sized block document at its intrinsic width.

For AppKit text wrapping, see [the Mason measurement contract](macos-mason-engine.md#text-measurement).

### AppKit responsive stylesheet heights

The NativeScript Core 9.1.4 provider accepts bare `rem` lengths using Core's
root font size. Bare `vh` and `dvh` fall through to the numeric prefix in
Core's [length converter](https://github.com/NativeScript/NativeScript/blob/9.1.4/packages/core/ui/styling/length-shared.ts).
An inactive AppKit window retained 10 points for both units when its content
height changed from 640 to 960 points. Chromium measured 64 and 96 CSS px.

Core only dispatches values containing `calc(` to its math evaluator.
Standalone `min()`, `max()`, and `clamp()` were rejected as heights.
Wrapping them in `calc()` works with point operands. Same-unit math can
reduce to a bare `rem`, but comparisons mixing `rem` and points still need
the root font size before evaluation. The
[Core math dispatch](https://github.com/NativeScript/NativeScript/blob/9.1.4/packages/core/ui/core/properties/index.ts)
and [Xplat stylesheet transform](../../../packages/cli/src/vite.ts) own
these stages.

```css
.dock {
  height: calc(min(448px, var(--content-height) / 2));
}
```

Supply `--content-height` as a logical length and update it on content resize.
The AppKit and Chromium fixtures measured 320 and 448 with this rule at
content heights of 640 and 960. The
[AppKit window mount](../../../packages/macos-appkit/src/nativescript-window.macos.ts)
already refreshes the CSS cascade when its content resizes.

### iOS text changes after Mason placement

NativeScript Core 9.1.3's `Label._requestLayoutOnTextChanged` can skip layout
when its last measurement fixed both axes. Mason's foreign-view placement can
produce that measurement even when the caller's height is auto. The native
string changes while the cached leaf and containing block keep their old size.
This is a Core/Mason interop boundary, not a reason to pin text heights in apps.

The NativeScript driver explicitly requests layout after changed text writes,
including the owning text view for logical rich runs. Mason Core beta.8's
foreign-layout hook then invalidates the leaf's cached measurement. Keep this
request after the value write and avoid it for unchanged plain text. Do not
replace the host or weaken the block-flow text growth/shrink regression.
See [Core's iOS Label](https://github.com/NativeScript/NativeScript/blob/9.1.3/packages/core/ui/label/index.ios.ts)
and [issue #273](https://github.com/octane-xplat/octane-xplat/issues/273).
