---
name: octane-xplat
description: Build, check, and troubleshoot Octane Xplat apps for web and NativeScript iOS/Android. Use for the first screen in a scaffolded app, shared components and styles, routing, platform-specific files, device services, or dev actions for QA.
---

# Octane Xplat app

Always use the full framework name **Octane Xplat** in prose, including
documentation, UI copy, and replies. Reserve **Octane** for the upstream
project and preserve exact identifiers such as the `octane` package and
the `xplat` command.

Shared TSRX can run on web and NativeScript. Work from the app directory
containing `package.json`. Check its scripts and `tsconfig.envs.json` for the
enabled targets.

## App layout

Keep one root `package.json` and one `src/` tree. Start with shared screens
and feature logic. Put target implementations beside the feature they belong
to, using suffixes such as `.android.ts`, `.ios.ts`, `.macos.ts`, and `.web.ts`
or the equivalent TSRX suffixes. Keep platform entry points in `src/`.
The starter uses `src/main.web.tsrx` for the browser and `src/main.ts` for
both phones.

Use the root `vite.config.ts` for web and NativeScript. Keep NativeScript's
settings in `nativescript.config.ts` and app-owned native code and resources
in `App_Resources/`. Leave the generated root `platforms/` ignored. For apps
with server, browser-only, or AppKit dependencies, review the
[native vendor exclusions](https://octane-xplat.goddardai.org/package-toolchain#keep-web-and-server-packages-out-of-native-development).

## Build the first screen

Edit `src/App.tsrx` for a first feature. The starter already loads it on every
enabled target. Put shared styles in `src/style.css`. If you replace the
starter counter, adapt its sample tests to the new interaction. If the app has
web enabled, run `bun run dev` and use the local address printed in the
terminal to check the main interaction. Follow the
[iOS or Android setup](https://octane-xplat.goddardai.org/toolchain#run-on-ios-and-android)
before running on a phone.

## Non-negotiables

**Render the app with each target’s renderer.** Never implement a non-web
target by loading the web version of the app in a WebView, whether hosted
remotely or bundled locally. Use shared Octane Xplat components and
target-specific implementations where needed.

**One element vocabulary per file.** Use portable components such as
`@octane-xplat/ui` in shared code. Put browser elements in a `.web` file and
native elements in a native-only implementation. Keep platform-authentic
imports such as `@octane-xplat/ui/ios` in the matching platform files.

**One public contract for platform leaves.** Keep an unsuffixed implementation
or declaration for the family. Keep exported names and public types identical.
Define props once and import that type in each implementation.
Import `./Card.tsrx` using the basename and explicit extension. The platform
checker and build select the matching leaf. See
[platform files](references/platform.md#write-a-platform-file-when-behavior-differs).

**Keep host-specific globals in host-specific code.** An unsuffixed file can
be a native default. Code that runs on several platforms should use shared
APIs such as `@octane-xplat/platform` for device capabilities.

**Shared styles:** Use `className` for static CSS and `style` objects for values
that change while the app runs. Octane Xplat's NativeScript renderer
uses Mason, powered by Taffy, for browser-like layout on iOS and Android. Check the
[renderer CSS compatibility reference](https://octane-xplat.goddardai.org/styling#css-compatibility-by-renderer)
for the CSS behavior of each target, including macOS AppKit. Keep
browser-specific rules in `@platform web` blocks and verify shared styles in
each running host.

**Smooth corners.** Use the shared `corners` prop on the UI primitive that
owns the surface, such as `<Card corners={16} />`. On web, primitive
`corners` clips children even with `overflow: visible`. Use `SmoothCorners`
for a smooth web surface that lets children extend beyond its edges or a pill
with a stylable keyboard focus ring. Use CSS `border-radius` for ordinary
rounded corners. See the [styling reference](references/styling.md#smooth-corners).

**Write all application UI markup in `.tsrx`.** When migrating a screen,
move its existing markup to `.tsrx` as part of the migration. Declare UI
components with a template body (`function Component(props) @{ … }`) and end
the body with markup directly, omitting `return`. Use `@if` and `@else` for
conditional markup and `@for` for repeated markup wherever they make the
render tree clearer. Keep derived values, event handlers, and business logic
in ordinary TypeScript, in the component or in `.ts` helpers.

```tsrx
import { Pressable, Text, VStack } from '@octane-xplat/ui'

export function PackingList(props: {
  items: { id: string; label: string; packed: boolean }[]
  onPack: (id: string) => void
}) @{
  const unpacked = props.items.filter((item) => !item.packed)

  <VStack>
    @if (unpacked.length > 0) {
      @for (const item of unpacked; key item.id) {
        <Pressable onPress={() => props.onPack(item.id)}>
          <Text>{item.label}</Text>
        </Pressable>
      }
    } @else {
      <Text>All packed</Text>
    }
  </VStack>
}
```

**Keep signal names suffixed with `$`.** Use `useSignal$` for state owned
by a component. Each module that reads signals on native needs a runtime
signals import, even when it receives the signal from another module. Use
`import 'octane/signals'` if the file has no named signals API to import.

```tsrx
import { useSignal$ } from 'octane/signals/client'
import { Pressable, Text } from '@octane-xplat/ui'

export function Counter() @{
  const count$ = useSignal$(0)
  <Pressable onPress={() => count$.set((value) => value + 1)}>
    <Text>{count$.get()}</Text>
  </Pressable>
}
```

Use `signal$` for shared module state and `derived$` for a computed value.
Write from event handlers, not while rendering.

```ts
import { signal$, derived$ } from 'octane/signals'

export const travelers$ = signal$(1)
export const seatsRemaining$ = derived$(() => 4 - travelers$.get())
export function addTraveler() {
  travelers$.set((count) => count + 1)
}
```

`query$` loads asynchronous data. A screen-owned query keeps its selection
local to the screen. `.latest()` reads without suspending. Use the
[data guide's boundary pattern](https://octane-xplat.goddardai.org/data#module-scope-vs-screen-scope)
when reading with `.get()`.

```tsrx
import { query$ } from 'octane/signals'
import { Text } from '@octane-xplat/ui'

export function TripTitle(props: { id: string; loadTitle: (id: string) => Promise<string> }) @{
  const title$ = query$(() => props.id, (id) => props.loadTitle(id))
  <Text>{title$.latest() ?? 'Loading trip…'}</Text>
}
```

**One `octane` per app.** Don't add a second renderer or duplicate the
package — two copies break the reconciler without a helpful error.

For component, routing, service, and styling usage, use the references below.
They show the supported names and matching code examples.

## Compiler rules that surprise

- `.tsrx` files can't declare `async` top-level functions — the compiler
  treats them as async components and the native build fails.
- Literal `@{` in JSX text parses as a code block. Render the sign separately:

```tsrx
import { Text } from '@octane-xplat/ui'

export function Handle() @{
  <Text>{'@'}{'traveler'}</Text>
}
```

- Effect dependencies are inferred from closure reads. An effect that only
  writes (refs, DOM) and never reads its driving prop won't re-run —
  declare dependencies explicitly when needed:

```tsrx
import { useLayoutEffect } from 'octane'
import { Text } from '@octane-xplat/ui'

export function Progress(props: { percent: number }) @{
  useLayoutEffect(() => { console.log('Progress changed') }, [props.percent])
  <Text>{props.percent}%</Text>
}
```

- Input handlers must be idempotent: store the supplied value rather than
  incrementing a counter for each input event. Web may dispatch more than once.

```tsrx
import { useState } from 'octane'
import { TextInput } from '@octane-xplat/ui'

export function NameField() @{
  const [name, setName] = useState('')
  <TextInput value={name} onChange={setName} accessibilityLabel="Name" />
}
```

The installed compiler and mapper use the program's JSX setting. Lint
requires a first-line pragma for raw native host tags in TSRX. A leaf that
renders only shared components can inherit the setting.

```tsrx
/** @jsxImportSource @octane-xplat/jsx */
export function NativeGreeting() @{
  <label text="Hello" />
}
```

When the program uses the shared Octane Xplat JSX setting, a browser leaf
selects DOM types with its first-line pragma. Vite selects the renderer.

```tsrx
/** @jsxImportSource @octane-xplat/jsx/dom */
export function BrowserGreeting() @{
  <p>Hello</p>
}
```

## Set up QA shortcuts with dev actions

Use dev actions to seed local fixtures, reset state, or open a specific scenario
in the running app. Use real input to verify taps, gestures, and keyboard paths.
The generated router already registers `xplat.navigate` in development.
Register app-wide shortcuts once in a module the app loads. Give each action a
stable, unique ID and declare its inputs, results, and effects for discovery.
For example, put this in `src/counter-state.ts` and use `counterState` in the
counter screen.

```ts
import { registerDevAction } from '@octane-xplat/platform/dev-actions'
import { createStore } from '@octane-xplat/ui/data'

export const counterState = createStore(0)

if (import.meta.env.DEV) {
  const action = registerDevAction({
    id: 'fixtures.reset-counter',
    title: 'Reset counter',
    description: 'Restore the counter to zero before checking the screen.',
    result: { fields: { count: { type: 'integer' } } },
    effects: { summary: 'Resets the local counter to zero', appState: true },
    run() {
      counterState.set(0)
      return { count: 0 }
    },
  })
  import.meta.hot?.dispose(() => action.dispose())
}
```

Keep declarations and handlers behind `import.meta.env.DEV`. Load any
fixture-only modules with a dynamic import inside that gate. Check that the
fixture code is absent from the production bundle. Keep actions scoped to
local test data. For shortcuts that depend on a mounted screen, see the
[component action example](https://octane-xplat.goddardai.org/development-actions#attach-actions-from-components).

Registration starts the app-side bridge using the starter's dev tooling.
On web, start `bun run dev`, open the app, and use a second terminal in the
app directory to discover and run the action. If several instances are ready,
pass the intended `appInstanceId` from the listing as `--instance`. The reset
returns `count: 0` and updates the counter screen.

```sh
bun run xplat actions list --json
bun run xplat actions run --action fixtures.reset-counter --json
```

Open the DevTools launcher with `bun run xplat devtools` and select **Actions**
to use the same registry. In a browser app running under `xplat dev web`,
**Alt+Shift+L** opens Actions for that tab.
See the [DevTools Actions guide](https://octane-xplat.goddardai.org/package-devtools#inspect-a-project-and-run-actions).

## Verify

Run lint and typecheck before handing back changes. Run the available test
and build scripts for the targets affected. Report the targets and interactions
you actually checked.

| Command | What it checks |
| --- | --- |
| `bun run lint` | The app's lint rules, including platform boundaries |
| `bun run typecheck` | Types in the environments declared in `tsconfig.envs.json` |
| `bun run test:web` | The app's web tests in jsdom |
| `bun run build` | The production web bundle |
| `bun run dev` | Starts the local web server |
| `bun run dev:ios` / `bun run dev:android` | Starts development on the selected phone target when its tooling is set up |

**Verify TSRX typechecking.** Follow the target project's supported toolchain.
A TypeScript 6 project configured with `@tsrx/typescript-plugin` runs
`tsrx-tsc`. For current Octane Xplat starters, see the
[TSRX typechecking guide](https://octane-xplat.goddardai.org/module-resolution#typescript).
Confirm the migrated `.tsrx` files appear in each applicable checker program's
file list, using `--listFilesOnly` where supported. If the listing is
unavailable or unclear, temporarily add a type error in a migrated component
and confirm the app's typecheck reports it. Remove the error and rerun the check.

**Verify both Lingui steps if the app uses localization.** Follow the
[Lingui setup guide](https://octane-xplat.goddardai.org/localization#setup)
for Octane Xplat's `tsrxExtractor` and a build macro transform that includes
`.tsrx`.
Run the app's extraction script and confirm a message from the migrated file
appears in the catalog. Compile the catalogs and build each affected target.
Look for the generated translation lookup or message descriptor in the emitted
code, or run the screen in another locale and confirm it displays the
translated message.

## Read next (only when needed)

- [Components](references/components.md) covers shared and platform widgets.
- [Styling](references/styling.md) covers shared screen migration, CSS, tokens,
  dark mode, and fonts.
- [Navigation](references/navigation.md) covers file routes, links, parameters,
  stacks, and modals.
- [Platform services and files](references/platform.md) covers device APIs and
  platform-specific implementations.
- [Live tweaks](https://octane-xplat.goddardai.org/package-tweaks) shows how to
  edit `useTweak` literals from the Tweaks tab in `bun run xplat devtools`
  while `bun run dev` is running. The macOS app can save changes to source.
- Check [known limits](https://octane-xplat.goddardai.org/known-limits) before
  using a feature on a new target. Find other guides in the
  [docs index](https://octane-xplat.goddardai.org/llms.txt) or the
  [complete text](https://octane-xplat.goddardai.org/llms-full.txt).
