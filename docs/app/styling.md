# Styling screens

> Change colors, spacing, fonts, and layout in screens shared by web and native apps.

**CSS** is how you describe appearance: colors, spacing, borders, and text
sizes. A **class** groups those choices under a name such as `card` so you
can reuse them. The starter's `src/style.css` is a place to put app styles.

If you're using an agent, describe the result: “Keep this screen readable
on a phone, with space between the buttons and a larger title.” Start with
shared styles and check the [renderer differences](#css-compatibility-by-renderer).
Use [platform files](../platform/module-resolution.md) when the component
itself needs to differ.

## The everyday rule

Use `className` to apply CSS classes to a component. Use `style` for a
value calculated while the app runs, such as dimming a disabled card.
The following component can go in a `.tsrx` file. Its `title` and `disabled`
props are options supplied by the screen using it.

```tsx
import { View, Text } from '@octane-xplat/ui'

export function Card(props: { title: string; disabled?: boolean }) {
  return (
    <View className="card" style={{ opacity: props.disabled ? 0.5 : 1 }}>
      <Text className="card-title">{props.title}</Text>
    </View>
  )
}
```

Add `.card { padding: 16px; }` and `.card-title { font-size: 20px; }` to
`src/style.css`, then use `<Card title="Packing list" />` inside your screen.
The title should be larger than ordinary text, with space around it.
`disabled={true}` dims the whole card.

```css
.card {
  padding: 16px;
}
.card-title {
  font-size: 20px;
}
```

- `className` is for layout, colors, fonts, borders, and other stable
  choices.
- `style` is for runtime values such as an animated position or a measured
  size.
- Use shared styles for the behavior your targets have in common.

Both props have public types you can reuse on your own components.
`ClassValue` is re-exported from Octane and accepts strings, numbers, nested
arrays, and conditional objects. Falsy values disappear; truthy numbers become
strings. `StyleProp` accepts a camelCase CSS property object or an inline CSS
string. If you previously imported `ClassName`, change that import to
`ClassValue`; `ClassName` has been removed.

```tsx
import { View, type ClassValue, type StyleProp } from '@octane-xplat/ui'

const count: number = 0
const classes: ClassValue = ['card', count && 'has-items', { selected: true }]

const style: StyleProp = { opacity: 0.8 }

const card = <View className={classes} style={style} />
```

## Smooth corners

Use `corners` on a UI primitive to give it a smooth outline and clip its
contents to that outline. Keep colors and spacing in CSS. For ordinary
rounded corners, use CSS `border-radius`. See the
[primitive corners guide](primitives.md#shape-the-corners-of-a-ui-primitive)
for curve options and supported platforms.

```tsrx
import { Card, Text } from '@octane-xplat/ui'

export function PackingCard() @{
  <Card corners={16}>
    <Text>Packing list</Text>
  </Card>
}
```

## Share a layout across renderers

When migrating an existing web screen, start with one component. Put this
row in a shared `PackingRow.tsrx` and render `<PackingRow />` in the screen.
The browser lays out the web version. Xplat's NativeScript renderer on iOS
and Android uses Mason, a browser-like layout engine powered by Taffy.
macOS AppKit also uses Mason through its own layout adapter. See the
[Mason project](https://github.com/triniwiz/nativescript-mason/blob/main/packages/nativescript-masonkit/README.md)
and the [AppKit renderer guide](../packages/package-macos-appkit.md#mason-layout-engine).

```tsrx
import { Text, View } from '@octane-xplat/ui'

export function PackingRow() {
  return (
    <View className="packing-row">
      <Text>Rain jacket</Text>
      <Text className="packing-status">Packed</Text>
    </View>
  )
}
```

Add these rules to `src/style.css`, or to the shared stylesheet imported by
each app entry. The two labels sit side by side. The gap is 8 CSS pixels in
the browser and 8 logical units on native. The `@platform web` block lets
users select the status text in the browser.

```css
.packing-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 12px;
}

@platform web {
  .packing-status {
    user-select: text;
  }
}
```

Keep the original web screen as the baseline while you move its components.
Compare it with the migrated version in a browser with a tool such as
[Sameframe](https://github.com/aleclarson/sameframe).
Run the shared screen in each native host you ship, such as the AppKit app
and the Android app. Check spacing, text wrapping and interactions at
representative sizes. A CSS portability check can give early feedback for
the renderers its rules cover.
If you find a regression, file a bug with the smallest shared component
and CSS that reproduce it, the affected target, and the expected layout.

## CSS compatibility by renderer

Use these shared styles and account for the differences on the renderers
your app uses.

| CSS | Web | NativeScript with Mason on iOS and Android | macOS AppKit |
| --- | --- | --- | --- |
| Flex layout and gaps | Browser flex and grid support `gap`, `row-gap`, and `column-gap`. | Mason handles flex and grid gaps, including spacing between `Text` children. | Mason containers accept `gap`, `row-gap`, and `column-gap` through the AppKit adapter. |
| Auto margins | Browser layout supports auto margins, including `margin: 0 auto`. | Mason layouts support auto margins on children, including text and shorthand. The preset can still [warn about auto margins](https://github.com/octane-xplat/octane-xplat/issues/322). | The adapter uses fixed margin lengths. Use flex alignment or `justify-content` to distribute free space on a shared row. |
| Lengths | `px` is a CSS pixel. Relative units follow browser CSS. | The preset converts stylesheet `px` to device-independent units. Percentages work for Mason sizes such as `width`. | Stylesheet `px` means logical points. The Mason adapter accepts percentages for sizes such as `width`, while margin edges use point lengths. |
| Selectors | Match classes and IDs against DOM elements. Use `:root` for page tokens. | Use classes such as `.packing-row` and `.ns-root` for app tokens. Element selectors see native host names. | Use classes and `.ns-root` for app tokens. Element selectors see AppKit host names. For `:nth-child()` styles, [assign a class from the rendered index](../packages/package-macos-appkit.md#apply-stylesheets). |
| Cascade | Browser cascade rules apply, including layers and `!important`. | Current presets preserve ordinary `@layer` blocks. Older Xplat builds flattened them. Use the patched dependencies that ship with your Xplat version. | The cascade uses layer order, specificity, then source order for ordinary rules. `!important` adds no priority. See [AppKit stylesheet rules](../packages/package-macos-appkit.md#apply-stylesheets). |

### Size a panel to its contents

On Chromium and AppKit, an auto-width panel in a start-aligned flex column can
size to its widest visible row. Keep the panel’s width cap and use a flex row
where children should sit side by side. The panel can grow or shrink as rows come
and go. AppKit’s build warns about `width: max-content` and
`display: inline-flex` in stylesheets because its CSS adapter cannot apply
those values.

```css
.menu-positioner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.menu-panel {
  display: flex;
  flex-direction: column;
  max-width: 256px;
}

.menu-row {
  display: flex;
  flex-direction: row;
}
```

## Required structure and optional chrome

`tokens.css` provides layout rules the components
need; `chrome.css` adds optional default colors, borders, and fonts. “Chrome”
means that visible decoration. The starter already imports `tokens.css`.

```ts
import '@octane-xplat/ui/theme/tokens.css'
import '@octane-xplat/ui/theme/chrome.css' // Optional default decoration.
```

Curated helper classes such as `gap-4`, `text-sm`, and `rounded-lg` live in a
separate optional stylesheet. Import it when you use those helpers. Components
keep their own required styles and do not need this utility sheet.

```ts
import '@octane-xplat/ui/theme/tokens.css'
import '@octane-xplat/ui/theme/chrome.css' // Optional default decoration.
import '@octane-xplat/ui/theme/utilities.css' // Optional curated helpers.
import './style.css'
```

These curated helpers retain Xplat's existing text sizes and squircle corners.
For example, curated `text-sm` uses 13px text with a 20px line height. Importing
the utility sheet is an explicit choice; it is separate from compiler-generated
utilities such as Bamboo's.

```tsx
import { Text, View } from '@octane-xplat/ui'

const summary = <View className="flex flex-col gap-4"><Text className="text-sm">Packed and ready</Text></View>
```

Import `@octane-xplat/ui/theme/tokens.css` in every web and native app. It
provides shared layout classes and browser normalization inside the low-priority
`xplat-structure` layer, so component geometry works without imposing a visual
theme.

```ts
import '@octane-xplat/ui/theme/tokens.css'
```

`@octane-xplat/ui/theme/chrome.css` is optional. It adds the package's default
colors, borders, typography, and control states in `xplat-chrome`, above the
structure layer. The starter template imports only `tokens.css`; demo and probe
apps also select default chrome and curated helpers. On the web, unlayered app CSS overrides the package layers, and app
layers declared after these imports override the package layers. Current Xplat
native builds also preserve ordinary cascade layers. Keep app styles after
the framework imports for a predictable order among rules of equal priority.

```ts
import '@octane-xplat/ui/theme/tokens.css'
import '@octane-xplat/ui/theme/chrome.css'
import './style.css'
```

Import stylesheets as JavaScript modules, in this order:

```ts
import '@octane-xplat/ui/theme/tokens.css'
import '@octane-xplat/ui/theme/chrome.css' // optional
import './app.css'
```

Avoid CSS `@import`: it bypasses the native preset's px-to-DIP rewrite and
web-only stripping.

## Define app tokens

A **token** is a named style value. For example, `--color-surface` can name
the background color you use on cards. Changing it updates every style that
uses that name, so you don't have to find and replace the color in each card.

```css
:root,
.ns-root {
  --color-surface: #fffdf5;
}
.card {
  background-color: var(--color-surface);
}
```

Add these rules to your app stylesheet. `:root` selects the browser root;
`.ns-root` selects the NativeScript root. Using both lets the variables apply
on web and phones.

```css
:root,
.ns-root {
  --color-surface: #fffdf5;
  --color-ink: #000;
  --space-4: 16px;
}

.card {
  background: var(--color-surface);
  color: var(--color-ink);
  padding: var(--space-4);
}
```

If the app omits `chrome.css`, define any color or type variables its own
stylesheet uses. Use the starter's [web entry](../../packages/create/template/src/main.web.tsrx)
and [native entry](../../packages/create/template/src/main.ts) as the baseline
setup. Change `--color-surface` and check the card background on both targets;
a native card that stays unchanged suggests a missing entry import or root
selector.

```css
:root,
.ns-root {
  --color-surface: #fffdf5;
  --color-ink: #222;
}
.card {
  background-color: var(--color-surface);
  color: var(--color-ink);
}
```

## AppKit text wrapping

In an experimental native macOS app, a label can use CSS to choose word wrapping
or one line, then clip the text or request an ellipsis when it exceeds its frame.
For example, put this class on a `Text` title. The complete string stays in the
native value. Native measurement, painting and installed-app checks for this CSS
path remain pending.

```css
.trip-title {
  width: 180px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
```

```tsx
import { Text } from '@octane-xplat/ui'

export function TripTitle() {
  return <Text className="trip-title">A long weekend in the mountains</Text>
}
```

The supported CSS modes are `white-space: normal | nowrap` and
`text-overflow: clip | ellipsis`. An explicit `Text` line limit still controls
the label; `maxLines={1}` forces one line. Whitespace mode can inherit from a
parent, while ellipsis must be requested on the text label itself. Removing
classes or styles restores the remaining cascade, then normal wrapping/clipping.
Other CSS modes warn and fall back to those defaults. Preserved whitespace,
balanced wrapping and CSS line-clamp are outside this subset.

```tsx
import { Text } from '@octane-xplat/ui'

export function CompactTitle() {
  return <Text maxLines={1}>Keep this complete title on one line</Text>
}
```

### Set the line height on macOS

On AppKit, CSS `line-height: 1.5` multiplies the label's font size. A label
with a 14-point font gets a 21-point line height. Descendants that inherit
the multiplier use their own font size. Use `21px` in CSS to keep the line
height fixed as the font size changes.

```css
.list-label {
  font-size: 14px;
  line-height: 1.5;
}
```

Use a number in an inline style object to set a fixed line height in points.
A string such as `'1.5'` follows CSS multiplier semantics on AppKit. For
formatted text, the containing label's font size determines the paragraph's
line height.

```tsx
import { Text } from '@octane-xplat/ui'

export function ListLabel() {
  return <Text style={{ fontSize: 14, lineHeight: 21 }}>List label</Text>
}
```

## AppKit text alignment

For experimental native macOS labels, `text-align` accepts `left`, `right`,
`center`, `justify`, `start` and `end`. Start/end follow the inherited CSS
`direction`, with left-to-right as the fallback. Physical left/right keep their
edge in either direction. This source path also refreshes alignment in
attributed text; native text measurement, justification and painting remain
unqualified.

```css
.amount { text-align: end; }
.rtl-copy { direction: rtl; }
.physical-left { text-align: left; }
```

Removing alignment or direction restores the remaining cascade, then the start
edge. Unsupported alignment/direction values warn and use those defaults.
Here, direction chooses the alignment edge; this does not add CSS bidi
overrides, vertical writing or per-span paragraph alignment.

```tsx
import { Text, View } from '@octane-xplat/ui'

export function Amount() {
  return <View className="rtl-copy"><Text className="amount">123.45</Text></View>
}
```

## AppKit borders

Use `border-top`, `border-right`, `border-bottom`, or `border-left` to set
the width, style, and color of one edge. A later declaration at the same
cascade priority can override any of those values individually.

```css
.approved-row { border-top: 0.5px solid #ebecec; }
.is-selected { border-top-color: #225588; }
```

Patterned borders are experimental. For native macOS attachment targets and
other outlined boxes, use `border-style: dashed` or `dotted`. AppKit draws
these through native shape-layer strokes and updates them when the box
resizes. A uniform pattern uses one rounded path;
side-specific styles keep separate widths and colors:

```css
.attachment-target {
  border-width: 2px;
  border-color: #225588;
  border-style: dashed;
  border-radius: 8px;
}
.mixed-edges {
  border-width: 2px;
  border-style: dotted solid;
  border-right-width: 4px;
  border-right-color: #b3261e;
}
```

`none` and `hidden` remove a side's paint and its border width from the native
layout. Removing a style declaration restores the existing native default:
explicit width without a style paints solid. `outline`/`outline-*` paints the
same style vocabulary on the expanded outline box — solid, dashed and dotted
stroke or band the ring; double, groove, ridge, inset and outset shade
per-side bands like the borders below:

```css
.no-border { border-style: none; }
.hidden-top { border-width: 2px; border-top-style: hidden; }
.solid-box { border-width: 2px; border-style: solid; }
```

AppKit also draws `double`, `groove`, `ridge`, `inset` and `outset` borders.
`double` needs at least 3 points of width to show two lines. The 3D styles
darken some sides to look raised or sunken:

```css
.sunken-well { border-width: 3px; border-style: inset; border-color: #888; }
.picture-frame { border-width: 6px; border-style: double; }
```

On rounded corners the inner edges of these bands stay straight. They have
not been checked on a running Mac yet.

The FileInput dropzone theme already requests dashed borders. This renderer
change supplies that source path; native dash/NSNumber bridging, corner joins,
resize/scale/antialiasing, shadow/clipping, input and installed-app qualification
remain pending. Source models do not establish pixel parity.

## Style one platform

Keep small differences beside the shared rules with a `@platform` block. This
card keeps its padding everywhere and gets a pointer cursor only on web.
Matching blocks disappear around their contents; other blocks and their
contents are removed during the build.

```css
.card {
  padding: 16px;
}

@platform web {
  .card {
    cursor: pointer;
  }
}
```

The toolchain config helper enables this for the command's selected target.
Native presets also include it. Keep Vite's default PostCSS transformer;
existing PostCSS config plugins still run.

```ts
import { defineConfig } from 'octane-xplat/vite'

export default defineConfig({})
```

Available targets are `web`, `ios`, `android`, `visionos`, `macos`,
`windows`, `linux`, or `gtk`. `mobile` groups iOS, Android, and visionOS;
`native` groups native renderer builds. A browser or DOM webview uses `web`
even on a phone. GTK uses `gtk`; the `linux` target name is reserved for a
native Linux renderer selected explicitly. These conditions only select
CSS. The AppKit and GTK renderers apply the selected rules.

```css
@platform mobile {
  .card { padding: 20px; }
}
@platform ios {
  .card { border-radius: 12px; }
}
```

Separate targets with commas when the same rules should apply to any listed
target. This card gets the padding on web or iOS. Nest blocks when both
conditions must match; the inner rule below applies only on iOS.

```css
@platform web, ios {
  .card { padding: 20px; }

  @platform mobile {
    .card { border-radius: 12px; }
  }
}
```

Blocks preserve ordinary CSS order, selector specificity, and cascade layers.
They may contain media queries, keyframes, or nested platform blocks. Nested
conditions must all match. Unknown names, empty list entries, and missing
block braces fail the build. For a whole stylesheet that differs, use
[CSS file variants](../platform/module-resolution.md#css-file-variants).

```css
@layer app {
  @platform web {
    @media (min-width: 800px) {
      .card { max-width: 640px; }
    }
  }
}
```

## Shadows on native

`box-shadow` works on web, iOS, and Android — the same declaration draws a
shadow everywhere, so you do not need a platform-specific utility.

```css
.floating-card {
  box-shadow: 0 2px 10px #00000029;
}
```

There is one native limit to know when a shadowed surface moves. On iOS the
shadow is drawn by a separate layer next to the view, and on Mason elements it
only catches up when the view is laid out again. Animating the element's own
`translateX`, scale, or rotate — including through `view.animate` — can leave
the shadow where it was. The build prints a warning when a stylesheet contains
`box-shadow`, so this stays visible instead of surprising you later.

To keep the shadow attached while a surface slides, move it by layout — animate
a position property such as `left` — or wrap the shadowed element and translate
the wrapper. Both keep the shadow owned by the moving layer.

## Use Bamboo CSS utilities

This is optional; you can keep writing ordinary CSS. **Utilities** are small
classes for individual choices such as padding or text color. Bamboo generates
those classes from your code.

Install `@octane-xplat/bamboo` and `@bamboocss/dev`, then create
`bamboo.config.ts`:

[`@octane-xplat/bamboo`](../../packages/bamboo) provides a restricted Bamboo
preset for shared web/iOS/Android styles. It disables browser preflight, puts
generated variables under `:root, .ns-root`, and includes only portable
colors, spacing, radii, flex, sizing, border, and typography utilities by
default. The full Bamboo browser preset can add CSS that NativeScript does not
support; extend the preset only after checking the properties on every target.

```ts
import { defineConfig } from '@bamboocss/dev'
import { xplatBambooConfig } from '@octane-xplat/bamboo'

export default defineConfig({
  ...xplatBambooConfig,
  include: ['src/**/*.{ts,tsx,js,jsx}'],
})
```

Add Bamboo to the root Vite config. Select Bamboo's native option for the
NativeScript targets. The toolchain supplies the framework defaults,
including the platform CSS compiler.

```ts
// vite.config.ts
import { buildTarget, defineConfig } from 'octane-xplat/vite'
import { bamboo } from '@octane-xplat/bamboo/vite'

export default defineConfig(() => ({
  plugins: bamboo({ native: buildTarget() !== 'web' }),
}))
```

Import `virtual:bamboo.css` immediately after the UI token stylesheet in both
app entries. This places the generated `xplat.utilities` layer after the
component layers that carry the `vx-*` rules. Unlayered app CSS takes
precedence over every layer.

```ts
import '@octane-xplat/ui/theme/tokens.css'
import 'virtual:bamboo.css'
```

Bamboo's Vite transform currently supports `.ts`, `.tsx`, `.js`, and `.jsx`;
keep `css()` calls in a `.ts` module and import the resulting class into `.tsrx`
until upstream [TSRX support](https://github.com/gajus/bamboocss/pull/125) is
released. [TSRX](https://tsrx.dev/) is a framework-agnostic TypeScript
language extension, not an Octane-specific module format.

```ts
// bamboo-styles.ts; use the generated class in your component.
import { css } from 'styled-system/css'

export const cardClass = css({ padding: '4', color: 'text' })
```

Bamboo token names are the UI theme variables without their prefix:
`color: 'warning'` compiles to `var(--color-warning)` and `borderRadius: 'md'`
to `var(--radius-md)`. The values come from wherever the variables are
defined — `@octane-xplat/ui/theme/chrome.css` ships a full default theme, or
your app can define its own under `:root, .ns-root`. The starter app defines
only `primary`, `onprimary`, `surface`, and `text`, so either import
`chrome.css` or add the variables for the tokens you use. A token with no
matching variable leaves its style without effect.

```css
/* app.css — define any theme tokens you don't get from chrome.css */
:root,
.ns-root {
  --color-warning: #e9af08;
  --radius-md: 8px;
}
```

```ts
// bamboo-styles.ts
import { css } from 'styled-system/css'

export const badgeClass = css({ color: 'warning', borderRadius: 'md' })
```

Use Bamboo's `_web`, `_mobile`, `_native`, or individual target conditions
for the same build-time selection. These use the `@platform` compiler above;
keep the toolchain's `defineConfig` helper or the platform CSS plugin in custom configs. The portable utility subset
still applies inside conditions. Bamboo platform conditions currently support
single renderer builds, not SSR generation.

```ts
// bamboo-styles.ts
import { css } from 'styled-system/css'

export const platformCardClass = css({
  padding: '4',
  _web: { color: 'primary' },
  _mobile: { color: 'text' },
  _ios: { borderRadius: 'lg' },
})
```

The harness configuration and [generated utility probe](../../packages/app/src/bamboo-styles.ts)
show the complete wiring. Native builds still run the xplat CSS checks, but
arbitrary custom CSS declarations are not rewritten into supported ones; use
the portable preset and review any warnings before extending it.

## Safe-area insets

A safe-area inset is the space needed to avoid a screen cutout or system bar.
On iOS and Android, Mason containers resolve the four safe-area `env()` values
from their owning native window. Loaded container roots bind automatically, and
changed insets re-evaluate dependent styles. This also covers generated Bamboo
classes.

```css
.chrome {
  padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
    env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
}
```

The runtime has headless parser, adapter and lifecycle coverage; native inset
callback dispatch and layout are still awaiting device qualification. The
preset warning reports that limit. Ordinary NativeScript controls and the
Windows preview still need inline native insets — there `env()` may contribute
zero. For those cases, keep the browser rule in a web condition:

```css
@platform web {
  .chrome { padding-top: env(safe-area-inset-top); }
}
```

For native controls without the core resolver, read the live inset and pass it through an inline style.
Using `undefined` when the inset is zero leaves the browser class in control.

```tsx
import { Text, View, useSafeAreaInsets } from '@octane-xplat/ui'

export function Chrome() {
  const insets = useSafeAreaInsets()

  return (
    <View className="chrome" style={{ paddingTop: insets.top || undefined }}>
      <Text>Player controls</Text>
    </View>
  )
}
```

## Font-family tokens

`chrome.css` provides `--font-sans` and `--font-mono` as portable fallback
lists; apps that omit it can define those variables themselves. The framework
cannot derive one family name from a font file: the web face name, the iOS name,
and the Android name are different identifiers. Apps own the registration and
override the token at the stylesheet boundary.

`xplat fonts add` is the turnkey path — run it from the app root with one
variable file, several static weights of a family, or a Fontsource package:

```sh
bun run xplat fonts add path/to/AcmeSans-Variable.ttf           # --font-sans
bun run xplat fonts add path/to/JetBrainsMono.ttf --token mono  # --font-mono
bun run xplat fonts add ./downloads/inter-latin-wght.woff2      # woff/woff2 are converted to ttf
bun run xplat fonts add @fontsource-variable/inter --install    # Fontsource package
bun run xplat fonts add @fontsource/roboto --weights 400,700    # static family, chosen weights
```

Font registration limits each input, converted font, and managed output to 16 MiB;
one plan can contain up to 32 MiB. Use Fontsource subsets or register smaller
collections in separate calls. If saved `src/fonts/fonts.json` data is invalid,
repair it before retrying so existing registrations are retained.

```sh
bun run xplat fonts add @fontsource/roboto --subset latin --weights 400,700 --install
```

It reads the font's own metadata (family, PostScript name, `fvar` weight range),
stages a `.ttf` in `src/fonts` — `.woff`/`.woff2` inputs are decompressed since
NativeScript registers only `.ttf`/`.otf` — writes the web `@font-face` into
`src/fonts.css` (imported from `main.web.tsrx`), and upserts a marked token
block in `style.css`: `--font-sans`/`--font-mono`/custom under
`:root, .ns-root`, plus a literal `font-family` on `.ns-root` and `body` for
`--font-sans`. Pass `--token none` to register files without wiring a token.
Options: `--name` (override the detected family), `--dir` (app root). Commit
everything the command writes — `src/fonts/`, `src/fonts.css`, and the token
block — so teammates and CI get the font binaries and registration together.

[Fontsource](https://fontsource.org) publishes free fonts — most of Google
Fonts and more — as npm packages: `@fontsource/<family>` for static families
and `@fontsource-variable/<family>` for variable ones. A Fontsource package
must be installed in the app (`--install` runs `bun add` when missing). The
web side imports the package's own CSS in `fonts.css` (Fontsource already ships
per-subset `@font-face` with `unicode-range`); the package's font files are
converted and staged under `src/fonts` for iOS/Android. Variable packages pick
the `wght` face; static packages take every weight in `--subset` (default
`latin`) unless narrowed by `--weights`. Android resolves `font-family` by
filename, so multi-weight static adds also emit weight-scoped `font-*` class
rules pointing at each file.

Only upright faces are supported today: italic files in a Fontsource package
are skipped, and a local italic file is registered as `font-style: normal` —
it applies only where `font-style` is already normal. To use an italic face,
register it under its own family (`--name 'Inter Italic'`) and apply that
family where you want italic text.

On the web, variable fonts use the `font-weight: min max` range. On iOS,
computed `font-weight` selects the font's `wght` coordinate
for text and editable controls, including weights supplied by classes or
inheritance. Normal text uses 400 even when the font file defaults to a
lighter instance. Android maps `font-weight` to `wght` on API 26+ (older
APIs load the file's default instance). On macOS, CSS weights select from
the available faces in a bundled font family. Use
[registered AppKit fonts](../packages/package-macos-appkit.md#choose-fonts)
to supply a descriptor at a specific weight.

Using the font: a `--font-sans` add restyles the whole app — `body` on web,
`.ns-root` natively — with no component changes, and `--font-mono` feeds the
framework's code styles. Pick a weight with the `font-*` utility classes or a
style value, which is also how a variable font selects its instance:

```tsx
import { Text, TextInput, TextArea } from '@octane-xplat/ui'

export function FontWeightPreview() {
  return (
    <>
      <Text>Normal weight</Text>
      <Text className="font-semibold">Semi-bold</Text>
      <Text style={{ fontWeight: 600 }}>Semi-bold</Text>
      <TextInput className="font-medium" defaultValue="Medium input" />
      <TextArea className="font-medium" defaultValue="Medium text area" />
    </>
  )
}
```

On iOS, an explicit `wght` setting overrides `font-weight`. Other variation
settings remain in effect; use this only when you need a precise coordinate:

```css
.precise-weight {
  font-weight: 700;
  font-variation-settings: 'wght' 550;
}
```

A custom token (`--token display`) declares only the CSS variable — reference
it in your own rules:

```css
.hero-title {
  font-family: var(--font-display);
}
```

On native, `var()` inside `font-family` is not guaranteed to resolve; if a
custom token does not apply there, write the family names the command reports
directly in the rule. `--token none` registers the files only — use those same
reported names in `font-family` declarations.

What the command writes, by hand:

```css
:root {
  --font-sans: 'Acme Sans', system-ui, sans-serif;
}
.ns-ios {
  --font-sans: 'AcmeSans-Regular', sans-serif;
}
.ns-android {
  --font-sans: 'acme-sans-regular', sans-serif;
}
.card-title {
  font-family: var(--font-sans);
}
```

| Target  | Register the font                                                                | Token value                          |
| ------- | -------------------------------------------------------------------------------- | ------------------------------------ |
| Web     | `@font-face { font-family: 'Acme Sans'; src: ... }`, or use an installed family  | `'Acme Sans', system-ui, sans-serif` |
| iOS     | Ship the file in the app fonts directory; use its internal/PostScript font name  | `'AcmeSans-Regular', sans-serif`     |
| Android | Ship the file in the app fonts directory; use the filename without `.ttf`/`.otf` | `'acme-sans-regular', sans-serif`    |

There is no `fonts remove` yet. To unregister a font, delete its file from
`src/fonts`, drop its `@font-face`/`@import` line from `src/fonts.css` and its
entry in `src/fonts/fonts.json`, and edit or delete the `xplat-fonts:*` block
in `style.css`. Swapping in a new file is easier: replace the input and re-run
`fonts add` — a file already listed in `fonts.json` is refreshed along with its
managed web face and every token that references it. A conflicting unregistered
file is preserved and produces an error; choose another input filename or
reconcile that file first.

```sh
bun run xplat fonts add ./downloads/AcmeSans-Variable.ttf
```

For a bundled face with different file and internal names, put both native
names in the platform-specific family list. NativeScript's `ns fonts` command
can print the CSS names for a font directory. Keep the token name (`--font-sans`)
stable in shared components; only the registered family value changes per
target. See the [NativeScript fonts guide](https://docs.nativescript.org/project-structure/src/fonts).

```css
/* Native stylesheet; the app bundles the matching .ttf file. */
.ns-ios,
.ns-android {
  --font-sans: 'AcmeSans-Regular', 'acme-sans-regular', sans-serif;
}
```

### AppKit fonts

The experimental macOS renderer uses Apple's system font by default, with the
requested size and weight. `system-ui`, `-apple-system`, and `sans-serif`
explicitly select it. Missing custom families fall back to the system font;
applications do not need to ship Geist.

```css
.card-title {
  font-family: system-ui;
  font-size: 20px;
  font-weight: 700;
}
```

Applications own custom font files and licenses. For app-owned native font
descriptors, call `registerFontFamily` before rendering and select the family
with a `fontFamily` style or the root's `fontFamily` option. The registry maps
CSS weights to native faces; registering a family does not change the default.
Installed AppKit families can also be selected by name.

```ts
// AppKit host bootstrap; regularDescriptor comes from your loaded font asset.
import { registerFontFamily } from '@octane-xplat/macos-appkit'

export function registerAppFont(regularDescriptor: NSFontDescriptor) {
  registerFontFamily('Acme Sans', [{ weight: 400, descriptor: regularDescriptor }])
}
```

The macOS harness's [font setup](../../apps/harness/macos/src/fonts.ts) loads its own
Geist assets and license, registers weighted descriptors, and explicitly sets
`fontFamily: 'Geist'` on its roots. Renderer-hosted popups and sheets inherit
the owning root's default family. Custom assets must also be included in a
packaged app; the harness embeds its font bytes and license in the host bundle.

```css
.card-title {
  font-family: 'Geist';
}
```

## Check layouts at different sizes

Neutral containers use [block flow](primitives.md#predictable-container-defaults).
Choose `HStack` or `VStack` when you need flex arrangement, and put spacing
classes on a container that explicitly selects flex or grid. Check a screen at a narrow
browser width and on a native device before adding a platform split.

```tsx
import { HStack, Text } from '@octane-xplat/ui'

export function Example() {
  return (
    <HStack gap={2}>
      <Text>Bag</Text>
      <Text>Ready</Text>
    </HStack>
  )
}
```

### Native AppKit window width

For an experimental AppKit screen, choose the layout from primary-window content
points with the platform hook. Treat the returned snapshot as read-only. See
[window and activity state](../platform/platform-services.md#read-appkit-window-and-activity-state)
for subpaths, fallbacks and qualification limits:

```tsx
import 'octane/signals'
import { useWindowSize$ } from '@octane-xplat/platform'
import { Text } from '@octane-xplat/ui'

export function WindowStatus() {
  const size = useWindowSize$().get()
  return <Text>{size.width >= 900 ? 'Wide layout' : 'Compact layout'}</Text>
}
```

## Wrap text on native

NativeScript uses `white-space: wrap` to let `Text`/`Label` content flow onto
multiple lines. It rejects the web value `pre-wrap`. If web also needs
`pre-wrap` to preserve whitespace, set the values in platform-specific styles:
use `pre-wrap` on web and `wrap` on native. Native `wrap` enables line
wrapping, but does not preserve repeated spaces and newlines like web
`pre-wrap`.

```css
/* style.mobile.css */
.note {
  white-space: wrap;
}
```

```css
/* style.web.css */
.note {
  white-space: pre-wrap;
}
```

## Tailwind and native

The [first-party release candidate](../packages/package-tailwind.md) documents
setup, generated-output diagnostics and remaining qualification limits. It
remains private; do not substitute the npm bootstrap placeholder for a release.

Tailwind is not yet a supported shared styling workflow. NativeScript's earlier
adapter fixes [have merged](https://github.com/NativeScript/tailwind/pull/227),
but its current output still needs Xplat-specific layout and CSS behavior
qualification. Do not add `tailwindcss` or `@nativescript/tailwind` to a shared
app on the assumption that matching class names guarantee matching behavior.
Use the restricted [Bamboo integration](#use-bamboo-css-utilities) or the
existing shared utility classes, and keep declarations in the shared CSS subset.

For theme propagation, supported CSS differences, and the cases where a
platform leaf is necessary, see the [styling notes](../../.agents/docs/notes/styling-notes.md) and the
[CSS support notes](../../.agents/docs/notes/css-support-notes.md).

## App-wide macOS appearance

Standalone AppKit apps receive the app's effective light or dark appearance
through the existing hook. The renderer supplies the initial value and observes
changes while consumers are mounted. Newly opened surfaces read the current
value. Choose your colors in the app; a fixed palette stays fixed. This hook is
app-wide and does not report a separate override on an individual window.

```tsx
import { Text, useColorScheme } from '@octane-xplat/ui'

export function AppearanceStatus() {
  const scheme = useColorScheme()

  return <Text>{scheme === 'dark' ? 'Dark appearance' : 'Light appearance'}</Text>
}
```

For an app preference, use the theme hook and preference setter. An explicit
choice holds through system changes; returning to system mode immediately uses
the current appearance. Hook subscriptions are released when consumers unmount.

```tsx
import { Text, useThemeScheme, setThemePreference } from '@octane-xplat/ui'

export function ThemeStatus() {
  const scheme = useThemeScheme()

  return <Text>{scheme}</Text>
}

export function followSystem() {
  setThemePreference('system')
}

export function chooseDark() {
  setThemePreference('dark')
}
```

Three related but distinct values are at play. `useColorScheme` reads the
system appearance — always `'light'` or `'dark'`, never an app override.
`useThemePreference` reads the app's preference — `'light'`, `'dark'`, or
`'system'` — so a settings screen can show which mode the user picked.
`useThemeScheme` resolves the two: the explicit preference when set,
otherwise the current system appearance. Non-component code uses the
matching `getColorScheme`, `getThemePreference`, and `getThemeScheme`
getters.

```tsx
import {
  Text,
  Pressable,
  useThemePreference,
  useThemeScheme,
  setThemePreference,
} from '@octane-xplat/ui'

export function ThemePicker() {
  const preference = useThemePreference() // 'system' | 'light' | 'dark'
  const scheme = useThemeScheme() // 'light' | 'dark'

  return (
    <>
      <Text>{`Mode: ${preference}, appearance: ${scheme}`}</Text>
      <Pressable onPress={() => setThemePreference('system')}>Follow system</Pressable>
    </>
  )
}
```
