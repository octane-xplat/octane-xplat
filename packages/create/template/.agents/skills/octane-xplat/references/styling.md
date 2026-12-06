# Styling

Use classes for static styling and inline style objects for values that change
while the app runs. Put the CSS in `src/style.css` and the component in a
`.tsrx` file.

```css
.trip-card {
  padding: 16px;
  border-radius: 12px;
}
```

```tsrx
import { View, Text } from '@octane-xplat/ui'

export function TripCard(props: { opacity: number }) @{
  <View className="trip-card" style={{ opacity: props.opacity }}>
    <Text>Your next adventure</Text>
  </View>
}
```

## Shared CSS

When moving an existing web screen into shared code, match the layout with
Octane Xplat components and keep its static styles in shared CSS. The
[shared layout example and renderer reference](https://octane-xplat.goddardai.org/styling#share-a-layout-across-renderers)
show how to do this. Keep browser-specific CSS in a `@platform web` block or
in a stylesheet imported by the web entry.

```css
@platform web {
  .trip-card {
    cursor: pointer;
  }
}
```

On AppKit with NativeScript Core 9.1.4, `:nth-child()` does not match by
sibling position. Use a class derived from the rendered index and key each item
by its stable ID. See the [shared list example](https://octane-xplat.goddardai.org/package-macos-appkit#apply-stylesheets).

Use the existing web screen as the baseline for a browser comparison with
[Sameframe](https://github.com/aleclarson/sameframe) or a similar tool. Run the
same screen in the macOS app and on Android when those are migration targets.
Compare spacing, wrapping and interactions at representative sizes. Use the
app's CSS checker for early feedback and file a bug with the smallest example
that reproduces a renderer difference.

## Smooth corners

Use the shared `corners` prop on the primitive that owns the surface. When
migrating a smooth corner from CSS, put the curve on that primitive and keep
its padding and color in CSS. Check that the installed UI version exposes
the prop before migrating an older app.

```tsrx
import { Card, Text } from '@octane-xplat/ui'

export function TripCard() @{
  <Card className="trip-card" corners={16}>
    <Text>Packing list</Text>
  </Card>
}
```

Use CSS `border-radius` for ordinary rounded corners. On iOS and Android, set
`overflow: hidden` to clip a primitive’s children to its smooth curve. On
web, primitive `corners` clips the whole surface, including children, even
with `overflow: visible`.
See the [primitive corners guide](https://octane-xplat.goddardai.org/primitives#shape-the-corners-of-a-ui-primitive).

Use `SmoothCorners` for visible child overflow, a border that follows the
curve, or a separate shadow. For a web pill with a smooth keyboard focus ring,
set `corners={1000}` and `web={{ focusRing: true }}` on `SmoothCorners` and
place a single control inside that fills the surface. Set the ring’s color,
width, and offset with the `--focus-outline-color`, `--focus-outline-width`,
and `--focus-outline-offset` CSS variables.
See the [working pill example](https://octane-xplat.goddardai.org/package-smooth-corners#add-a-smooth-keyboard-focus-ring-on-web).

## Tokens and dark mode

The starter imports the framework's tokens. They provide shared layout rules; the starter
defines its app palette in `src/style.css`. Use the palette tokens in your CSS.

```ts
import '@octane-xplat/ui/theme/tokens.css'
```

```css
.trip-card {
  background-color: var(--color-surface);
  color: var(--color-text);
}
```

Use `useColorScheme()` to follow the system theme. Apply the matching class to
the root so the token colors follow the theme; a user preference can override
this in the starter's `src/App.tsrx`.

```tsrx
import { View, Text, useColorScheme } from '@octane-xplat/ui'

export function ThemePreview() @{
  const scheme = useColorScheme()
  <View className={scheme === 'dark' ? 'dark' : 'light'}>
    <Text>Ready for your next trip</Text>
  </View>
}
```

## Fonts

System fonts are the default. Add a custom font when your app needs one.

`bun run xplat fonts add <file>` registers a font everywhere: stages a `.ttf`
into `src/fonts` (iOS/Android pick it up from there; `.woff`/`.woff2` inputs
are converted), writes the web `@font-face` into `src/fonts.css`, and wires
`--font-sans` (or another token via `--token mono|none|<name>`) in
`style.css`. Fontsource packages work too —
`bun run xplat fonts add @fontsource-variable/inter --install` imports the
package's own CSS on web and stages its converted files natively (upright
faces only — italic files are skipped). Variable fonts carry their weight
range on web, iOS, and Android. macOS uses AppKit face selection for CSS
weights. Family names differ per target; the command reads them from the
file itself. See the styling guide at
https://octane-xplat.goddardai.org/styling for the per-target table.

```sh
bun run xplat fonts add ./Inter.ttf
bun run xplat fonts add @fontsource-variable/inter --install
```
