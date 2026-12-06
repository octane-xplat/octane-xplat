# Styling notes

> Implementation record for the styling system. Strategy: **shared CSS-ish language first, style objects for dynamic values,
> `styled()`-style variants as the component API.** NS has a real CSS engine —
> unlike RN — so we don't need to invent a styling runtime. Flutter/Tamagui
> inform the _authoring API_, not the implementation.

## Current stylesheet contract

The required `tokens.css` contains unstyled layout and browser normalization in
`@layer xplat-structure`. The optional `chrome.css` adds default colors,
typography, borders, and state treatments in the later `xplat-chrome` layer.
The optional `utilities.css` owns the curated helper classes in `utilities`;
components keep private helper styles in structure/chrome and do not require it.
Import selected sheets as JavaScript modules so NativeScript receives px-to-DIP conversion
and web-only stripping. Native builds retain cascade-layer blocks and order
statements through both per-file transforms and emitted assets. Unlayered app
CSS outranks package layers on web and native; import order does not replace
layer precedence.

```ts
import '@octane-xplat/ui/theme/tokens.css'
import '@octane-xplat/ui/theme/chrome.css'
import '@octane-xplat/ui/theme/utilities.css' // Choose curated helpers or a compiler.
import './app.css'
```

The generated starter imports `tokens.css` only and owns any palette it wants
in its app stylesheet. Demos opt into default chrome; maintained app, preview,
and probe entries select curated helpers explicitly.

All entries declare the order `theme, xplat-structure, xplat-chrome, utilities`.
This lets the optional compiler and UI agree on precedence regardless of which
entry reaches the stylesheet first. The curated sheet retains its legacy text
sizes and squircle radii; it is a separate workflow from Tailwind. The Tailwind
plugin rejects its marker even when imported as a separate CSS module.

The private Tailwind `ui.css` entry registers UI color/radius names using
`@theme reference inline`. It emits references to runtime-owned variables,
never a frozen copy or self-referencing root declarations. Regenerate its
inventory with the Tailwind workspace's `sync:ui-theme` script after UI token
names change. The shared `--spacing` is a 4px base for generated utilities;
legacy `--space-*` component variables do not redefine that scale.

```ts
import '@octane-xplat/ui/theme/tokens.css'
import './app.css'
```

Package stylesheets must never ship an unlayered rule that competes with
authored classes for the same property: it outranks every `@layer` block on
web and native engines. Keep defaults inside an early declared
layer, or rely on the platform's initial value when no declaration is needed
(smooth-corners overflow, issue #204).

## Shared class value types

UI and the shared JSX facade re-export Octane's `ClassValue` unchanged.
The former UI `ClassName` export is removed. Numeric conditions, nested
readonly arrays, and conditional objects use the upstream contract.

```tsx
import { View, type ClassValue } from '@octane-xplat/ui'

const count: number = 0
const classes: ClassValue = ['trip-card', count && 'has-items', [42]]
const card = <View className={classes} />
```

Source/compiler evidence (2026-10-20): Octane 0.11.0's
[`normalizeClass`](https://github.com/octanejs/octane/blob/0.11.0/packages/octane/src/class-names.ts)
stringifies truthy numbers and omits `0` and `NaN`.
`@octane-xplat/nativescript-octane` 0.2.5 omits all numbers and declares a narrower
recursive type. Its local patch re-exports Octane's type and adds numeric
normalization; remove those changes when upstream provides both. GTK also
normalizes truthy numbers; macOS already does. Node contract tests cover these
normalizers without running a native UI.

## Original shared pipeline

The original layout sketch follows. Current tokens live under
`packages/ui/src/theme/`; entries import stylesheets as JavaScript modules
rather than CSS `@import` so native transforms run. See [styling](../../../docs/app/styling.md).

```
packages/ui/theme/
  tokens.css        — required structure and cross-platform normalization
  chrome.css        — optional default colors, spacing, radii, and typography
  base.css          — element-type defaults per vocabulary (Label vs span…)
  utilities.css     — optional curated helpers; Tailwind v4 integration awaits qualification
apps/*/app.css      — per-app layer importing the shared sheets
```

**Tailwind is not a qualified shared workflow yet.** The previous upstream
blocker [NativeScript/tailwind#226](https://github.com/NativeScript/tailwind/issues/226)
was fixed by [#227](https://github.com/NativeScript/tailwind/pull/227), merged
October 6, 2026. The released adapter 4.1.0 retains gap/max-width/nowrap,
visibility:hidden and supported media queries. Do not repeat the earlier claim
that these fixes remain pending.

The adapter still targets NativeScript core rather than Xplat's Mason property
surface. With the official Tailwind 4.3.5 compiler it removes `display` and
`position` utilities. It preserves cascade layers but flattens arbitrary `@supports`
blocks and removes `@property` registration. The maintained
[qualification runner](../../../tools/tailwind-qualification/README.md)
compares emitted declarations and browser CSS behavior before/after adaptation;
its separate `qualify:xplat` task measures production CSS from fresh Xplat
tarball consumers in Chromium. Neither substitutes a browser for a native
renderer or a Linux webview session. The adapter emits no
warnings for the isolated precedence, feature-gate and variable-inheritance
mismatches in that corpus. Its transformation source matches upstream main at
`6e6be375a93fcf60f57fb7ccf14d39381fc2d5cc`.

Prefer an optional Xplat-owned adapter around the official compiler if these
contracts can be qualified. Do not introduce a second utility generator or a
runtime styling system. Preserve user-authored CSS and report unsupported
generated output instead of silently stripping it. Keep Tailwind dependencies
outside UI and the CLI runtime.

Compiler integration belongs in Vite's `config` hook after platform CSS setup,
not in `configResolved`: resolved environments already carry their own CSS
configuration. The first-party integration uses the public Tailwind node compiler
and oxide scanner with fresh state for each source snapshot: the PostCSS
wrapper retains removed utilities in its cache, so native validation errors
otherwise survive removing the rejected class. Preserve the compiler AST and
original sources instead of serializing/reparsing CSS; let the owning build
pipeline perform final minification. See the
[integration boundary](../../../packages/tailwind/README.md).

Evaluate integration cost with isolated installed packages, not generated CSS
byte counts. The qualification tool's `measure:cost` task compares the official
PostCSS compiler, a direct composition with NativeScript's adapter, and Xplat's
integration using the same pixel theme. Keep emitted rule inventories and
source-removal behavior beside build/watch timings: removing required layout
rules is not an optimization. Package bytes describe the installed dependency
closure; shared peers, download compression and disk deduplication are separate
costs. The [qualification workflow](../../../tools/tailwind-qualification/README.md)
documents the measurement boundaries. Runtime support remains a separate gate. Generated values also pass a
conservative per-property boundary: intrinsic widths, contextual colors,
unsupported alignment modes and unitless/percentage line heights fail before
native setters. Mobile generated line heights fail even for absolute lengths:
NativeScript's iOS paragraph bridge assigns `lineSpacing`, and Android calls
`setLineSpacing(extra, 1)`. Both add spacing instead of setting a CSS line box.
See [iOS Core 9.1.3](https://github.com/NativeScript/NativeScript/blob/9.1.3-core/packages/core/platforms/ios/src/UIView%2BNativeScript.m)
and [Android Core 9.1.3](https://github.com/NativeScript/NativeScript/blob/9.1.3-core/packages/core/ui/text-base/index.android.ts).
Use font-size-only utilities such as `text-[14px]` in shared candidates;
`text-sm` also emits a line height and is rejected on mobile. AppKit/GTK retain
absolute lengths, with rendering qualification separate. This is not a complete CSS
grammar validator, and runtime variable contents remain app-owned. The
[candidate guide](../../../docs/packages/package-tailwind.md) carries the app
setup and explicit release limits.

Qualify generated CSS in both a plain CSS consumer and an installed UI app.
The opt-in `qualify:app` task packs UI's workspace closure and checks that the
app and UI resolve one Octane runtime. Keep the verifier outside scanned source:
expected class names in test code must not generate the utilities being tested.
Wait for document-theme effects separately from scoped color changes. Preserve
actual emitted app CSS separately from the base consumer's stylesheets; neither
browser gate establishes native layout or SSR/hydration support.

Use the official scanner's file inventory to select Xplat's platform leaves
before extracting candidates. Exclude foreign-platform siblings and shadowed
fallbacks of the same source extension; otherwise browser-only utilities in a
`.web` file can fail native compilation. Keep all discovered files and source
directories watched, including shadowed fallbacks: deleting the preferred leaf
must restore its fallback's classes. Explicit inline candidates remain shared
and receive the selected target's generated-output validation. This is source
selection, not a replacement parser or module-graph tree shaking.

CSS vocabulary alone does not identify the source platform: the Linux webview
configures `css('web')` and `resolve.conditions: ['linux', 'web']`. Infer its
Linux source preference from those module conditions while retaining browser
CSS (including modern colors and browser selectors). A direct `linux` CSS
target also denotes that browser host. Keep GTK's `gtk` target on the separate
native adaptation path. Do not infer native CSS consumption from an OS name.

Vite 8.3.6's production CSS extraction emits CSS text assets without a CSS map
asset from PostCSS output. Compiler maps and development CSS maps therefore do
not establish production CSS-map support. Keep that limitation explicit until
the extraction path supplies them; see
[Vite's CSS plugin](https://github.com/vitejs/vite/blob/v8.3.6/packages/vite/src/node/plugins/css.ts)
and [Tailwind's optimizer branch](https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/@tailwindcss-postcss/src/index.ts).

All native builds retain ordinary cascade layers. The platform CSS plugin's
`preserveLayers` capability is true by default; optional compilers do not need
to enable a separate normalizer or serializer path. This matters when a leaf
package imports structural defaults after the app's CSS: an unlayered app
class still overrides those defaults. The maintained SmoothCorners/ViewShot
geometry fixture exercises class/style changes and removal with this import
order. Keeping only generated layers while flattening framework sheets would
change precedence.
Native pixel normalization walks declaration values, preserving selectors,
directive arguments, quoted text, URLs, and media-query preludes.
The desktop cascade's parser does not preserve declaration importance, and
its custom-property map inherits ancestor values without `@property` metadata.
Keeping layers alone therefore does not establish full Tailwind semantics.

The desktop `var()` resolver preserves guaranteed-invalid `initial`, complete
fallback arguments, and whole-value invalidation.
Do not split fallback colors/functions at commas or turn unresolved variables
inside `calc()` into zero. The owning cascade tests preserve those cases;
[#203](https://github.com/octane-xplat/octane-xplat/issues/203) tracks the shared
fallback bug inherited from NativeScript. Released
[Core 9.1.3](https://github.com/NativeScript/NativeScript/blob/9.1.3-core/packages/core/ui/core/properties/index.ts#L183)
still truncates fallback functions and substitutes `unset` inside expressions.
Xplat's registry and pinned Windows-preview patches now backport the relevant
[variable settling/fallback repair](https://github.com/NativeScript/NativeScript/commit/104483872bf3114978f4b1cef4aeac92ca4ef3d1)
and [whole-value invalidation](https://github.com/NativeScript/NativeScript/commit/c7f905d03c054b2b43ac1419a489d5fa2282a3d6).
They preserve complete fallbacks, evaluate forward custom-property references
before consumers, store invalid variables as `null`, and clear failed setter
updates instead of retaining or caching the preceding style. The Windows preview
already contains part of that work; its patch completes the missing behavior.
The separate invalid `color-mix()` converter repair in the latter upstream commit
is not included. Generated modern colors remain rejected by the native adapter.

`packages/cli/test/native-css-variables.test.mts` executes the installed Core
evaluator, Style variable maps, and CssState against modeled platform boundaries.
Those checks establish the listed substitution and update cases, not native
layout, painting, or full CSS dependency-cycle semantics. Verify release-tag or
installed-patch identity before treating a cached dependency source as upstream
evidence. These repairs do not add `@property` registration or non-inherited
defaults; those still require host qualification.

Core 9.1.4's [Color tests](https://github.com/NativeScript/NativeScript/blob/9.1.4-core/packages/core/color/color.spec.ts#L33-L36)
reject `light-dark()`. On background AppKit, both Aqua and Dark Aqua produced
the same failure on View and Button for `color`, `border-color`, and
`background-color`. It occurred with a direct `light-dark()` and when a
custom property supplied the function. Core substituted the custom property
but left `light-dark()` intact, including inside `color-mix()`. The views
retained their default text color, had a black two-point layer border, and
had no layer fill. Select a concrete light or dark token with the native
theme selectors. The probe verified that those tokens also work as
`color-mix()` inputs.

AppKit's rich-text stylesheet path selects a whole-value `light-dark()` arm
using the text control's effective appearance before handing the result to
Core. It supports a `color-mix()` inside the chosen arm after variable
substitution. The
[background attribute probe](../../../packages/macos-appkit/test/fixtures/rich-text-styles.macos.tsrx)
covers a mix with an inherited variable and composition after a window
appearance change.

Mixed percentage/length calculations are another native boundary. Core 9.1.3's
[`PercentLength.parse`](https://github.com/NativeScript/NativeScript/blob/9.1.3-core/packages/core/ui/styling/length-shared.ts#L81)
rejects an unresolved contextual width calculation after CSS evaluation. Mason
core beta.8's
[`cssLengthToDip`](https://github.com/octane-xplat/nativescript-mason/blob/core-v1.0.0-beta.8/packages/nativescript-mason-core/style.ts#L645)
leaves mixed results unresolved and its width accessor falls through to Core.
The private adapter rejects generated `calc()` expressions containing both `%`
and pixel/DIP literals; this conservative syntax check leaves authored CSS
unchanged and does not infer types for runtime variables. Installed-source
contracts preserve scalar percentage arithmetic and demonstrate the failed mixed
conversion. This is source/Node evidence, not layout evidence. Track the owning
gap in [#213](https://github.com/octane-xplat/octane-xplat/issues/213). Relax the
boundary only after the owning host can carry contextual lengths through sizing
and real layout checks confirm the result.

An earlier iOS simulator probe measured layer precedence: a loaded Label's
normal layered/unlayered opacity resolved to `.75` as expected; two important
layer rules resolved to `.75` instead of the expected `.25`. This is native
runtime CSS-state evidence, not native painting or OS input evidence. Locate
the raw case and results through Silo's `tailwind-ios-cascade` artifact keys.
Resolve those contracts, or reject unsupported combinations explicitly, before
shipping native support. Tailwind remains private; the explicit curated helper
and restricted Bamboo workflows remain the supported choices.

### Curated utilities and generated utilities

The curated stylesheet is a separate opt-in workflow, not a stock Tailwind
implementation. It retains the established Xplat text sizing (for example,
`text-sm` is 13px/20px and `text-2xl` is 28px/36px), extra text minimum heights,
and squircle radius treatment. Moving those definitions out of structure and
chrome removes competing definitions from a Tailwind app. Do not import both
utility sheets or add compatibility aliases between them.

Browser generated utilities follow the official compiler with the shared pixel theme:
`text-sm` is 14px/20px, `text-2xl` is 24px/32px, and radius classes do not add
squircle treatment. The `ui.css` entry binds color/radius variables to UI's
runtime values. Component-specific `vx-*`, `btn`, `chip`, and `input` rules
remain owned by structure/chrome, independent of the utility workflow.
Mobile generated font-size/line-height combinations are rejected rather than
reusing those browser line boxes; use font-size-only classes in shared sources.

A `--color-<key>` token and generated class segment share the same name:
`text-onprimary` reads `--color-onprimary`; `bg-danger` reads `--color-danger`.
Use explicit theme declarations for additional app tokens, and let the official
compiler own the resulting class vocabulary and ordering.

```css
:root,
.ns-root {
  --color-onprimary: #fff;
}
.text-onprimary {
  color: var(--color-onprimary);
}
```

### Why CSS vars carry the theme

- NS supports `--x`, `var(--x, fallback)`, nested fallbacks, scoped and
  unscoped vars, `calc()` — and vars inherit down the view tree.
- Root classes `.ns-root`, `.ns-ios`, `.ns-android`, `.ns-dark`, `.ns-light`,
  `.ns-landscape`, `ns-modal` give the same hook points as `:root`/`.dark` on
  web. Token override = class toggle on both platforms.
- `view.style.getCssVariable()` reads vars from JS natively; web
  `getComputedStyle` is forbidden in shared code — wrap in a `useThemeToken()`
  platform hook.

### Media queries — genuinely shared

NS 8.8+ implements MQ L3: `orientation`, `min-/max-width`, `min-/max-height`,
`device-width/height`, `prefers-color-scheme`, `not`, nesting, `@keyframes`
inside `@media`, and `matchMedia()` + `MediaQueryList` with `change` events —
the same API shape as the web. So:

```css
@media (min-width: 768px) {
  .workspace {
    flex-direction: row;
  }
}
@media (prefers-color-scheme: dark) {
  .workspace {
    background-color: #222;
  }
}
```

- Stylesheet-level responsive design can literally share the same CSS.
- `useMediaQuery(query)` hook has identical semantics both sides.

### Original dark-mode proposal and root-boundary evidence

The shipped API is `setThemePreference` plus `useThemeScheme`, with
module-level state forwarded to independent overlay roots (decision #34).
The `ThemeProvider` discussion below is the earlier proposal.

```tsx
import { Text, Pressable, useThemeScheme, setThemePreference } from '@octane-xplat/ui'

export function Example() {
  const scheme = useThemeScheme()
  return (
    <Pressable onPress={() => setThemePreference('dark')}>
      <Text>Theme: {scheme}</Text>
    </Pressable>
  )
}
```

Two coherent options: (a) media-driven (`prefers-color-scheme`, follows
system, works identically both sides); (b) class-driven (`.dark` / `ns-dark`
root class, app-controllable). Recommend **(a) as default + (b) override** —
a `ThemeProvider` that sets the root class, falling back to the media query.

```tsx
// Proposed provider behavior, not a shipped ThemeProvider API.
import { View, Text } from '@octane-xplat/ui'

export function ProposedThemeRoot(props: { dark: boolean }) {
  return (
    <View className={props.dark ? 'dark ns-dark' : 'ns-light'}>
      <Text>Preview theme</Text>
    </View>
  )
}
```

**Latency (iOS sim)**: `setState` → post-commit `useEffect` (i.e.
render + native prop application) ≈ **1ms** for a root `className` swap
(`dark ns-dark` toggled on the app root view). The JS-side commit is
synchronous; pixel-visible time then depends on the next native layout
pass (not measured — needs visual confirmation).

**Verified (iOS):** `ns-dark` applied on the app root does
**not** cross into pushed `Page` roots, the sheet root, or the modal
root (each is a separate native view tree — verified absent in all
three). Token _values_ do cross: `getCssVariable('--color-primary')`
returns the same `#4f46e5` inside every root — tokens live at the app
stylesheet scope, not the class scope. Consequence for the
`ThemeProvider` design: theme **state** must cross roots through a
module-scope store (the same seam as `lastDemo`), and every root —
each pushed `Page`, sheet, modal — applies `ns-dark` to _its own_ root
view. A class on one root can never reach another.

```tsx
import { Text, useThemeScheme } from '@octane-xplat/ui'

export function Example() {
  const scheme = useThemeScheme()
  return <Text>Theme in this root: {scheme}</Text>
}
```

## Rules for shared components

1. Static styling = `className` only. No `<style>` blocks (web-only), no
   inline `style` for static values.
2. `style` objects reserved for _computed_ values (animated, data-driven).
   Numbers = dip/px normalized in leaf; colors/units are strings.
3. Only use CSS properties inside the **intersection** of both engines —
   maintain `.agents/docs/notes/css-support-notes.md` once the prototype reveals the real
   subset. Known traps to encode early:
   - `vertical-align` (not `-alignment`); unknown props **drop silently** — and
     NS recovers _per declaration_, so a rule can half-apply. The preset's css
     pass now warns on the confirmed-silent set (margin-auto,
     position fixed/sticky, float, pre-wrap) plus box-shadow's layout-sync
     limit; a fuller property allowlist is enforced by `bun run check:css`
   - no `position` CSS natively → `Absolute`/`Grid` primitives instead
   - no `display:none` → `visibility: collapse` (removes from layout too)
   - **no `transition` property** — animations are `@keyframes`/`animation-*`
     only, and only ~12 properties animate (opacity, translate/scale/rotate,
     width/height, background-color, perspective, transform). No
     `animation-play-state`; `direction` accepts only `reverse`; unitless
     `animation-delay` is seconds; no `fill-mode` → values snap back.
     → state-transition animations need the JS facade or keyframe classes
   - `box-shadow` **renders natively** (issue #190 corrected the "inert"
     diagnostic): iOS draws a sibling shadow layer, Android a
     `BoxShadowDrawable` background. On standard NS views it tracks
     `translateX`/`view.animate`; on Mason elements it re-syncs **only on
     layout** — transform-only moves leave the shadow behind (verified from
     the Mason iOS `syncShadowLayer` call graph + consumer runtime evidence).
     For sliding Mason surfaces, animate position/frame or transform an
     ancestor so the shadow stays with the moving layer. NS iOS renders
     `inset` as outset; Mason iOS and Android honor `inset`
   - units: stylesheet `px` is rewritten to `dip` by the preset's css
     transform (NS `px` = device pixels, ~1/3 on a 3x device — silent
     miniaturization without it); inline `style` numbers are already dips;
     `%` measures differently
   - `overflow`, `gap`, flex shorthand parity — verify per property
     (`gap` confirmed on FlexboxLayout; GridLayout needs it per-cell);
     `zIndex` verified working on NS 9 (iOS `layer.zPosition`)
   - selector traps: bare `[attr]` matches nothing; sibling combinators
     unverified; `!important` unverified; typo'd selector chain kills a rule
     silently
   - **className swap can leave stale native backgrounds** — the
     `''`-then-set workaround may belong in our driver patch or leaf
   - `line-height` = additive spacing on NS, total line box on web — token
     files carry both notions
   - `corner-shape: squircle` is the default corner treatment on the radius
     scale (decision #38): iOS uniform via `CALayer.cornerCurve`, iOS
     non-uniform via a core patch (superellipse paths); Android ignores,
     non-Chromium web degrades to round. Circles (`border-radius` ≥ 50%)
     stay `round` — squircle at full radius is a squircle disk, not a circle.
     For one identical caller-tuned curve on every target, see
     [smooth-corners](../../design/smooth-corners.md) (decision #88)
   - `spring` curve in keyframes = UIKit spring iOS vs BounceInterpolator Android
4. Fonts: register in `App_Resources`/font plugin natively, `@font-face` on
   web; shared `font-family` tokens resolve per-platform.
5. Icons: `Icon` primitive owns the SF Symbol ↔ font icon ↔ SVG mapping
   (see primitives.md).

## The component API over it (`styled()`)

Tamagui-shaped, CSS-backed:

```ts
import { View, styled } from '@octane-xplat/ui'

const Card = styled(View, {
  base: 'rounded-lg bg-surface p-4',
  variants: { elevated: 'shadow-2', destructive: 'bg-danger' },
})
```

- `base`/`variants` are class strings → clsx composition (Octane already does
  clsx-style `class` everywhere). A class value is a boolean variant; an
  option→class record is an enumerated variant whose prop takes the option
  names; `defaultVariants` supplies the value when the prop is omitted.
- Dynamic variant→style escape: `style` prop still available.
- Keeps TypeScript prop inference: `styled()` exports typed variant props —
  `boolean` flags for class variants, option-name unions for enumerated
  variants (`StyledDef`/`StyledVariantSelection` in props.ts).

**Verified on iOS:** the component-factory shape hits a real universal
constraint — component elements require the compiler-stamped
`UNIVERSAL_COMPONENT` mark, and `@{ }`/JSX only lowers at module-level
declarations, so `styled` can't author a component inline. The native leaf
stamps the mark itself (`defineUniversalComponent` + `universalComponent`
from `octane/universal` — both public); web is a plain nested `@{ }`
component. If upstream blesses a factory path, this becomes a driver-level
fix. Verified: `<DangerBtn danger className="extra">` →
`btn,bg-danger,extra`; variant props are consumed, not leaked.

```tsx
import { Pressable, Text, styled } from '@octane-xplat/ui'

const DangerBtn = styled(Pressable, { base: 'btn', variants: { danger: 'bg-danger' } })
export function Example() {
  return (
    <DangerBtn danger className="extra">
      <Text>Delete</Text>
    </DangerBtn>
  )
}
```

## Layout vocabulary honesty

NS layout is a set of _classes_ (stack/grid/flex/dock/absolute/wrap), not one
box model. Our HStack/VStack/Grid/Stack primitives (primitives.md) deliberately
mirror that. Do not try to make web flex/grid pretend to be NS layouts inside
shared files — shared code composes primitives; leaf impls pick the right
layout class per platform. `gap` is supported on FlexboxLayout (NS 9: gap/
rowGap/columnGap — the `.gap-*` utilities work); GridLayout has no gap.

```tsx
import { HStack, VStack, Text } from '@octane-xplat/ui'

export function Example() {
  return (
    <VStack gap={4}>
      <HStack gap={2}>
        <Text>Bag</Text>
        <Text>Ready</Text>
      </HStack>
    </VStack>
  )
}
```

## Platform CSS compilation

`css(target)` selects one platform stylesheet sibling and compiles
`@platform target { ... }` blocks. Native presets install it before native
CSS rewriting; browser configs install it explicitly. The PostCSS pass also
handles rules loaded by CSS `@import`. AppKit applies the result through its
vendored NativeScript selector engine (decision #123); GTK applies the
same engine through `@octane-xplat/css-engine` (decision #124).

Vite 8.3.0's CSS `@import` resolver uses a private resolver containing aliases
and its own file resolver, bypassing ordinary `resolveId` plugins. Xplat uses
the alias `customResolver` hook so imports from JavaScript and CSS choose the
same file. This hook is deprecated upstream, and its current declarations omit
an asynchronous return even though the runtime awaits it; Xplat uses a narrow
type adapter. Evidence: source inspection of `packages/vite/src/node/idResolver.ts`,
`packages/vite/src/node/plugins/css.ts`, and `packages/vite/src/types/alias.d.ts`
in [Vite 8.3.0](https://github.com/vitejs/vite/tree/v8.3.0/packages/vite/src),
plus `packages/cli/test/css-platform.test.mts` build and dev-server tests.
Remove the adapter when the declarations accept async resolvers; replace the
alias hook when Vite exposes a CSS import resolver extension. This is build
and dev-server evidence, not native runtime qualification.

The compiler preserves existing inline or file-based PostCSS configuration.
It requires Vite's PostCSS transformer and fails explicitly if Lightning CSS
is selected as the transformer; Lightning CSS minification remains compatible.

### Bamboo platform conditions

Bamboo 1.56.2 validates every compiler-owned class against its final stylesheet
and seals an output digest in `bamboocss:output-finalizer:*`. Removing excluded
platform rules earlier makes valid platform conditions fail that check.
Xplat defers only `virtual:bamboo.css` during builds, runs the original
finalizer unchanged, then filters platform blocks, emits a replacement named
with a hash of the filtered payload, and updates asset references and source
maps. Native CSS consumption runs afterward. Dev serving filters directly.
This preserves upstream missing-rule and changed-output validation rather than
disabling pruning or introducing dummy declarations.

Deferred sheets reach Vite's CSS minifier (esbuild or Lightning CSS) before the
finalizer runs, and minifiers warn on the unknown `@platform` at-rule — one
`[lightningcss minify] Unknown at rule: @platform` line per block. Vite 8.3
emits that warning through `config.logger.warn`, outside Rollup `onLog`, and
explicitly clears `customAtRules`/`visitor` in the minify call, so the at-rule
cannot be declared or the warning filtered by a plugin hook. Instead
`xplat-platform-defer`, a second PostCSS plugin registered by `css`,
rewrites deferred `@platform` blocks as `@layer xplat-platform-<targets>`
wrappers during module processing. Layers are standard CSS: they minify
silently, cannot merge or reorder across layer boundaries, and keep every
class reachable for Bamboo's digest and reachability checks. The post-finalizer
projection decodes the layer names and applies the same matching/removal as
`@platform` (nested platform blocks become nested layers, so ordering and
cascade position are preserved). `hasPlatformConditions` gates the projection
on either marker. An authored layer named `xplat-platform-<valid targets>`
would be treated as a platform block — an accepted collision.

Evidence: source inspection of Bamboo 1.56.2
[`prune-static-css.ts`](https://github.com/gajus/bamboocss/blob/1.56.2/packages/vite/src/prune-static-css.ts),
[`plugin.ts`](https://github.com/gajus/bamboocss/blob/1.56.2/packages/vite/src/plugin.ts),
and [`css-output-module.ts`](https://github.com/gajus/bamboocss/blob/1.56.2/packages/vite/src/css-output-module.ts),
plus `packages/bamboo/tests/platform.test.mts`. Filename and source-map
adaptation follows the upstream MIT-licensed output adapter's approach.
The integration is pinned to the named finalizers and must be rechecked on
Bamboo upgrades. An upstream API for platform-excluded classes or a sanctioned
post-validation stylesheet projection could remove this adapter. SSR's deferred
cross-environment stylesheet rewriting is not qualified; platform conditions
fail explicitly in SSR generation. These are build checks, not mobile runtime
evidence.

### Qualification on 2026-10-18

The maintained `packages/cli/test/css-platform.test.mts` checks replacement,
fallback, explicit composition, `@import`, user aliases, raw and inline
imports, sibling addition/removal, nested conditions, layers, keyframes,
invalid syntax, and existing PostCSS configuration. Sibling existence changes
restart Vite because its import-resolution cache survives module invalidation;
ordinary stylesheet edits retain Vite's normal CSS HMR.

`tools/web-verification/scripts/platform-css.mts` verifies actual computed browser styles
without image capture. An isolated UI probe also passed on web and the iPhone
18 Pro simulator: web selected `.web.css` and measured blue text with 11px
padding; iOS selected the shared sheet and measured the iOS color with 13 DIP
mobile padding. The simulator was shut down after the reserved run. This is
style application evidence, not OS-input or pixel-parity evidence. Android
has generated-output coverage; Android, AppKit, GTK, and Windows runtime
qualification is not claimed. Bamboo has generated-output, native-consumer
ordering, watch rebuilds, written HTML/manifest references, explicit rejection
of missing compiler/SSR setup, and packed-declaration checks;
its platform conditions were not separately exercised on a device.
