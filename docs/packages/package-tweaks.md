# `@octane-xplat/tweaks`

> Live-tweakable values for Octane Xplat apps

`useTweak` marks a literal — a color, a number, a label — as editable while
the app runs under `xplat dev`. The
[devtools app](package-devtools.md) shows every tweak in its Tweaks tab,
where you change values and see the result immediately; pressing Save writes
the new literal back into your source file.

```tsrx
import { Text } from '@octane-xplat/ui'
import { useTweak } from 'octane-xplat/tweaks'

export function Greeting() @{
  const title = useTweak('Welcome')
  <Text>{title}</Text>
}
```

With the dev server running, change `Welcome` to `Hello` in the Tweaks tab
and the screen updates in place. The change lives only in the running app
until you press Save — nothing touches your files before that.

## Set up tweaks

New apps created with `bunx create-octane-xplat` already include tweaks:
the generated `vite.config.ts` loads the plugin before the Octane plugins.

```ts
import { defineConfig, octane, css, boundary, tweaks } from 'octane-xplat/vite'

export default defineConfig({
  plugins: [tweaks(), css('web'), ...octane(), boundary('web')],
})
```

For an existing app, add `tweaks()` in the same position — first in the
plugins array, so it instruments `useTweak` calls before the Octane
compiler transforms them. On native targets pass it through the native
config's `extra.plugins` (the template does this for you).

The plugin strips itself out of production builds: a `xplat build` bundle
contains the plain literal, no tweaks code or metadata.

## Edit a running app

Start development the usual way — tweaks need the shared dev server:

```sh
bun run xplat dev web
```

Open devtools in a second terminal. It finds running `xplat dev` servers,
opens your app automatically, and shows separate Tweaks and Styles tabs
next to the built-in tabs:

```sh
bun run xplat devtools
```

Each `useTweak` call becomes a row named after its literal. Numbers and
colors get matching inputs; strings and booleans get text fields and
toggles. Give a tweak an explicit name, a group, or a custom input when
the default does not fit:

```tsrx
import { View } from '@octane-xplat/ui'
import { useTweak } from 'octane-xplat/tweaks'

export function Card() @{
  const radius = useTweak(8, {
    name: 'card.radius',
    group: 'card',
    input: { type: 'number', min: 0, max: 40, step: 1 },
  })
  <View style={{ borderRadius: radius }} />
}
```

Use **Filter tweaks** to find a tweak by name or show every tweak in a named
group. Tweaks and Styles remember their own filters when you switch tabs.

Edits apply live to every mounted instance. When you have unsaved changes,
click **Save to source** to write the new values back to the source literals.
In the macOS DevTools app, **⌘S** runs the same action for the active editor.
**Revert** drops unsaved value edits and returns to the literals in your files.
These actions leave pending changes in Styles untouched.

Number fields support the up and down arrows and the stepper buttons. Hold
**Alt** or **Option** for a half step, **Shift** for ten steps, or both for a
tenth of a step. Number fields respect the configured minimum and maximum.
Click a color swatch to open the picker and enter an opacity from 0 to 100.
Search a choice menu when it has more options than fit on screen.

## Edit styles

Open the **Styles** tab to edit inline `style={{…}}` objects and Bamboo
`css()` calls found by the same plugin. For example, add this component to
an app with `tweaks()` configured, then open its screen:

```tsrx
import { Text, View } from '@octane-xplat/ui'

export function StyledCard() @{
  <View style={{ padding: 16, borderRadius: 8 }}>
    <Text>Try changing the padding in Styles.</Text>
  </View>
}
```

In **Styles**, choose **Pick element**, then click the card in your web app.
The editor shows the style sources associated with that element. Change
`padding` to preview the result. **Filter properties** searches within the
selection. Dynamic expressions remain read-only.

Styles uses the same number, color, and choice controls. Stepping a CSS
length keeps its unit, so stepping up from `12px` produces `13px`. Use the
chevron on a shorthand, shadow, or background image to edit its parts.
For example, expand `boxShadow` to add or reorder layers, or expand
`backgroundImage` to edit a two-stop linear gradient. Raw text is available
for complex values. When browsing color and choice options, dismiss the
menu to restore the previous value or select an option to keep it as a draft.

**Save to source** writes style edits to your files. **Revert**
discards unsaved style edits. Neither action changes pending Tweaks values.
Each tab's unsaved count and Save include its own edits to components that
are no longer on screen. Property and element filters do not narrow Save.

### Add the first Bamboo property

In a [Bamboo project](./package-bamboo.md), pick an element with no editable
style source and choose **Add Bamboo property**. For example, pick a
`Text` that has no style declaration of its own.

```tsrx
import { Text } from '@octane-xplat/ui'

export function PlainLabel() @{
  <Text>Pick this label in Styles</Text>
}
```

Choose a property such as `paddingLeft` and enter `17px`. You can see the
change in the running web app. **Revert** removes the preview, and
**Save to source** shows which files will change before you confirm. In a
Bamboo-scanned `.tsx` file, Save adds an inline `css()` call through
`className`. In `.tsrx`, Save adds the call to a sibling style module and
imports its class into the template. Bamboo must scan that style module.

```ts
// In the sibling style module
import { css } from './styled-system/css'

export const labelStyle = css({ paddingLeft: '17px' })
```

The picker can add a rule to web JSX elements and common Xplat primitives
such as `View` and `Text`. A rule applies to every instance of that source
tag. Tags with prop spreads and custom component wrappers may require adding
the class in source.

### Pick and edit Bamboo tokens

When DevTools can load your Bamboo configuration, its Styles editor lists
color and font tokens for Bamboo style sources. To create and edit tokens
from DevTools, start with a JSON file named `devtools.tokens.json` in your
app directory. Put an empty object in it.

```json
{}
```

Import the file into the Bamboo theme so saved tokens are available to your
app. Add the following to your app's `bamboo.config.ts`, keeping any other
configuration your project already uses.

```ts
import { defineConfig } from '@bamboocss/dev'
import tokens from './devtools.tokens.json'

export default defineConfig({
  theme: { extend: tokens },
})
```

Point the Tweaks plugin at the same file in your Vite configuration.

```ts
import { tweaks } from '@octane-xplat/tweaks/vite'

export const tweaksPlugin = tweaks({ editorTokenFile: 'devtools.tokens.json' })
```

Restart your dev server. In Styles, open a color or font editor and choose
**New token**. To make an alias for an existing token, turn on **Semantic
token** and choose its reference. **Save token** writes to the JSON file.
Tokens from other configuration files remain available to select. Use the
normal **Save to source** button to save any style changes that use the token.

## Limits

- Tweaks are live only under `xplat dev`. Apps started directly with `ns run`
  and production builds carry the plain literal.
- The native devtools app runs on macOS only and builds itself with the
  macOS host packages. Add them once:
  `bun add -D @octane-xplat/macos-build @octane-xplat/macos-appkit @nativescript/macos-node-api`.
  The browser `/devtools/app/` panel has neither editor tab.
- Style drafts preview on web only; Save still writes the source edit for
  inline styles on any target.
- Save rewrites your source files — commit or check the diff before
  saving edits you are unsure about.

[API reference](https://octane-xplat.goddardai.org/api-tweaks)
