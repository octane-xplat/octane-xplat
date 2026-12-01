# @octane-xplat/tweaks

Live-tweakable values (`useTweak`) for Octane Xplat apps, edited from a
devtools panel, written back to source only on Save.

## Layout

- `src/` — runtime hook (`useTweak`, `useTweakStyles`, `useTweakStyles` web
  leaves), shared protocol types (`protocol.ts`), and the app client
  (`client.ts`). Ships source with `web`/`native`/`default` export conditions,
  like framework leaf packages. Hook code lives in `.tsx`.
- `src/vite/` — the Vite plugin (`./vite` subpath, Node only, emitted JS +
  declarations to `dist/vite/` and `types/vite/`; plugin goes **before** the
  Octane plugins). The plugin must not runtime-import `.ts` source such as
  `protocol.ts` from outside `src/vite/` — shared message types are
  type-imported only.
- `src/devtools/` — the Tweaks and Styles devtools panels (`./devtools` and
  `./devtools/styles` subpaths, source shipped). `octaneXplat.devtoolsPanel`
  in package.json lists both; the
  devtools desktop app's `devtoolsPanels` Vite plugin default-imports the
  module (a `defineDevtoolsPanel` result) into its bundle. Transport is the
  plugin's `connection` prop — `sendToBackend('tweaks', targetId, msg)` plus
  `from:'backend'` frames for the selected target; `model.ts` picks among
  `backends()` with channel `tweaks` (auto-selects a sole backend, `hello`
  on select and on reappearance). Panel icons are inlined `IconifyIcon`
  data — never `icons:` virtual specifiers, which consumer configs cannot
  resolve. The AppKit scroll-measure hook lives in the `.macos` leaf.
- `test/` — `node --test` unit tests (`test:e2e` in `apps/tweaks-playground`
  is the transport integration test).

## Transport — protocol v5 over the devtools hub

`TWEAKS_PROTOCOL_VERSION = 5`. There is no standalone socket: the app opens
`openDevChannel<ServerToApp, AppToServer>('tweaks', 5)` from
`@octane-xplat/devtools/app` lazily on first mount and re-sends the full
mounted set on every `live` transition; the Vite plugin's backend runs
`connectDevBackend('tweaks')` from `@octane-xplat/devtools/backend` inside
`configureServer` and is inert (transform/strip still apply) when not under
`xplat dev`. Hub session ids are clientIds; a session's platform is its
label. Panels open with a `hello` frame and receive `state`; `saveResult` /
`savePreview` go to the requesting panel only, `picked` to all panels. Hub
frames are capped at 256 KiB — the backend logs `oversize` channel errors.

The dev gate is the bare `__OCTANE_TWEAKS__ === true` marker; the plugin
substitutes it in served modules (Vite's dev client pipeline does not apply
`config.define` to package source outside root). Apps may import the runtime
from either `@octane-xplat/tweaks` or the umbrella `octane-xplat/tweaks`;
the plugin's `resolveId` re-resolves its injected `@octane-xplat/tweaks/dev`
imports from its own package.

## Conventions

- Bun; `workspace:*` for workspace deps; root catalogs for external pins;
  erasable TS only (no enums, namespaces, parameter properties).
- Styles: `src/vite` also extracts static CSS — bamboo `css({…})` calls and
  inline `style={{…}}` — into a style manifest. Style drafts edit live
  (inline via `useTweakStyles`/`__tw` from `@octane-xplat/tweaks/dev`; bamboo
  via `__twCss` marker classes + a web MutationObserver leaf) and are written
  back on Save through `planStyleEdit`. Bamboo preview compiles drafts
  through `loadConfigAndCreateContext` in-memory (optional `@bamboocss/node`,
  degrades to `preview:'unavailable'`); the native `__twCss` leaf is a
  pass-through — bamboo sites mount on web only.
- `pick`/`picked` implement web click-to-pick (`state.picking`); `savePreview`
  returns the same plan Save would write as capped per-file unified diffs.
  Editor models filter state by scope and send that scope on save, preview,
  and revert; the backend applies it before planning writes, including
  unmounted entries. Responses echo scope because both tabs share one hub
  panel connection. Omitted scope explicitly operates on both editors.
  The backend cannot see panel disconnects — the panel sends `pick:false` on
  unmount to end a pick. Styles requires an element selection. A browser
  pick and the DevTools shortcut share the runtime lookup for tagged style
  sources. For Bamboo projects, eligible JSX tags carry a dev-only marker
  for a pending source. The panel requests pending sources by selection so
  they do not inflate the mounted-site snapshot. Save writes a static
  `css()` call inline for scanned TSX or to a sibling `.style.ts` module
  for TSRX, and checks the original template before creating the rule.
  Creation takes the normal HMR path so the new import and CSS are compiled.
