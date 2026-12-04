# Toolchain notes

> **Filename update (2026-09-28):** the app shell now lives in `apps/harness`; current module suffix rules are in [module resolution](../../../docs/platform/module-resolution.md). Historical build notes below may use the former `.native` suffix.

> Detailed build and release record. Two builds, one tree. The dev loop should feel like one project even though
> it is two pipelines.
>
> **Owns:** #7 version matrix & patches · **Status:** matrix defined ·
> **Blocks on:** Q17 · **Decisions:** #15 (+ invariant #3, single octane
> copy) · **Validated by:** web `vite` + `ns run ios` running concurrently off
> one tree, one `.tsrx` save broadcasting to both (lab-experiment, iPhone 17
> Pro sim, 2026-09-25).

## Build matrix

|                | Web                                   | iOS                                                            | Android                         |
| -------------- | ------------------------------------- | -------------------------------------------------------------- | ------------------------------- |
| Bundler        | vite + `@octanejs/vite-plugin`        | `@nativescript/vite` + `vite-octane`                           | same                            |
| Renderer scope | DOM renderer owns all component files | `nativeScriptRenderers` owns all component files               | same                            |
| Entry          | `main.web.ts` → `createRoot`          | `main.native.ts` → `Application.run` + `renderNativeScriptApp` | same                            |
| Resolver       | `.web` chain                          | `.ios`→`.mobile`→unsuffixed                                    | `.android`→`.mobile`→unsuffixed |
| HMR            | vite dev server                       | on-device via HTTP ESM + `hmrUniversalComponent`               | same                            |
| Output         | static site / SSR server              | `.app`/`.ipa`                                                  | `.apk`/`.aab`                   |

## Dev loop

- `vite dev` (web) + `ns run ios` / `ns run android` run concurrently against
  the same tree — **verified** (lab-experiment, iOS sim): three vite
  processes coexist — web on `:5200` (pinned in `apps/harness/vite.web.config.mts`)
  plus, per native target, `vite serve` (the device-facing dev server) and a
  `vite build --watch` bundle emitter. The ns server prefers `:5173` and
  auto-bumps on collision (the device discovers the actual port from synced
  app metadata, not a hardcoded value — measured: server on `:5174`, device
  HMR still connects). No watcher contention: each vite keeps its own
  chokidar watch on the shared `src/`/`packages/` trees; the duplicated fs
  watch is the only cost.
- One save hot-updates every running target independently — verified: a
  `packages/demos` `.tsrx` edit broadcast `[hmr-ws][update] … recipients=1`
  to the device while the web server transformed the same module.
- **Native HMR scope is an allowlist** (upstream `getHmrSourceRoots` in
  `@nativescript/vite`): the app source dir + the roots named in the app's
  tsconfig `compilerOptions.paths`. A workspace package that is imported but
  absent from `paths` builds and serves fine, but edits to it never reach
  `handleHotUpdate` — the save is dropped _silently_, no log line. Harness
  fix: `apps/harness/tsconfig.json` maps `@octane-xplat/app`, `@octane-xplat/demos`,
  `@octane-xplat/ui`, and `@octane-xplat/platform`. `xplat doctor` warns when
  an imported workspace package is missing from `paths`.
- **Patch installs of source-served deps** (pnpm/bun `patchedDependencies`)
  rewrite `node_modules` outside Vite's watcher — historically the `/ns/m`
  transform caches kept serving pre-install code until restart. The 8.0.20
  patch fingerprints each resolved dep file at serve time (mtime+size) and
  purges the module graph + shared transform cache on drift, so the next
  fetch is fresh without a restart. Bound: a rewrite preserving both mtime
  and size stays stale; the device still re-fetches via its normal
  update/reload path.
- `recipients=N` in `[hmr-ws][update]` counts attached `/ns-hmr` websocket
  clients (real count via the `vite-octane` patch). `recipients=0` means the
  broadcast reached nobody — the device stays stale with no error.
- The ws client attaches only on the `ns run`-initiated launch. A manual
  `xcrun simctl launch` still boots dev-session modules (HTTP ESM works —
  `[probe]`/`[demo]` logs flow) but no ws client attaches, so subsequent
  saves report `recipients=0`. Android is stricter: a manual `am start`
  boots the _inlined bundle_ with no HTTP boot at all. Restore HMR by
  relaunching through `ns run`.
- Element registry modules self-accept (`import.meta.hot?.accept()`) so
  re-registration recreates live native instances without remount.
- **HMR model verified**: every component module self-accepts via
  `hmrUniversalComponent`; named and default exports both hot-swap; edits
  propagate to the nearest accepting importer; entry edits reload the module
  graph in-process. Named exports remain convention (hygiene), not a hard
  requirement.
- NativeScript Vite 8.0.17 fixes percent-encoded path-style `/ns/m` and Vue
  `/ns/sfc` requests (NativeScript/NativeScript#11483). The stable Vite patch
  no longer carries those decoding changes; it remains for the unrelated
  resolver, dependency-bundle, and `.mobile` suffix fixes.

### Nested linked dependency URLs

`@nativescript/vite@8.0.17` can find a linked package's private dependency but
send Vite a URL for a different location. The earlier Xplat fallback patch
retained `/node_modules/...` whenever the match was inside the app root. For
an app dependency `auth: link:./framework/packages/auth`, this request found
`app/framework/packages/auth/node_modules/@fixture/sign-in/common.js` but
attempted to transform the nonexistent app-root path:

```text
/ns/m/node_modules/@fixture/sign-in/common
→ /node_modules/@fixture/sign-in/common.js  (404)
```

NativeScript Vite 8.0.20 now retains a candidate only when its path identifies the
file found. Otherwise it emits `/@fs` plus the discovered filesystem path,
even inside the project root. Query suffixes, platform candidate order,
hoisted dependencies, and symlink-to-source transforms keep their behavior.
Direct linked dependencies retain precedence. Their enclosing workspaces are
discovered through the upstream cached workspace-root helper, then scanned
once with the existing two-level package scan. This also covers a linked auth
package depending on a workspace secure-storage package whose private
`node_modules` owns `@nativescript/secure-storage@4.0.2`:

```text
app → link:./octane-xplat/packages/auth
    → workspace @octane-xplat/secure-storage
    → node_modules/@nativescript/secure-storage/index.android.js
```

The regression covers pnpm and package.json workspace markers, candidate
mapping with a query suffix, and HTTP 200 for the explicit Android filename.
Discovery does not recursively traverse dependency graphs or arbitrary
directories; it shares the existing per-workspace and per-project caches.
The fallback search remains first-match because the served URL no longer
contains the importer; this does not resolve conflicting dependency versions.

Evidence: [the maintained regression](../../../packages/cli/test/vite-node-modules-fallback.test.mts)
checks mapping and real Vite loading, including extensionless `/ns/m` HTTP
requests returning 200 with and without `?v=123`. Its HTTP adapter calls the
upstream request/transform helpers without starting device/session services.
Read-only consumer evidence at Opals commit `2d61dfec` records the same HTTP
404→200 result using an app resolver workaround; device startup was not
retested. Relay references: `upstream-xplat-015-android-dev-extensionless-plugin-import`
and `upstream-xplat-015-android-linked-module-url-fix`.

Released in [NativeScript#11559](https://github.com/NativeScript/NativeScript/pull/11559)
with Vite 8.0.20: the local linked-checkout discovery and candidate-anchoring
hunks are removed. The separate app-local pnpm store scan remains patched.
No Android build or device runtime verification is claimed by this regression.

### Dev-loop troubleshooting

| Symptom                                             | Cause                                                            | Fix                                                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Save logs no `[hmr-ws][update]` at all              | File outside HMR scope — not in app src or tsconfig `paths`      | Map the package in the native app's tsconfig `paths` (`xplat doctor` flags it)               |
| Update logs `recipients=0`, device stays stale      | No `/ns-hmr` ws client attached                                  | Relaunch via `ns run` (manual `simctl`/`am start` doesn't reattach); see below               |
| `recipients=0` right after a manual device relaunch | ws attach requires the livesync-driven launch                    | `ns run ios` / `ns run android` again                                                        |
| `recipients=0` on physical Android                  | `adb reverse` mapping died (adbd restart) or missing ws plugin   | `adb reverse tcp:<vite-port> tcp:<vite-port>`; declare `@valor/nativescript-websockets`      |
| Web changes its port unexpectedly                   | Native dev server prefers `:5173`; whichever starts second bumps | Pin the web `server.port` (harness uses `5200`); device always self-discovers                |
| `HTTP import failed … %5B` in device boot log       | `/ns/m` doesn't decode bracketed route filenames                 | Patched locally + filed as NativeScript#11455; drop the patch when a release carries the fix |
| Two checkouts' `ns run` sessions interfere          | Sim install + `bundle.mjs` injection are shared mutable state    | Serialize `ns run` per simulator; concurrent runs clobber each other's bundle                |

- `.tsrx` everywhere for renderer-owned files; `.ts` helpers
  never call hooks (slotter emits `from 'octane'` — DOM runtime; under a
  universal rule they're _validated_ not compiled).
- Typecheck via `tsc --runExternalCode --noEmit` per target config (`.tsrx` needs the
  patched tsc).

### Native plugin declaration ownership

Declare native plugins used by an app's resolved features directly in its own
`package.json`. `@octane-xplat/ui` peers only `octane` and optional
`@nativescript/core`; plugin-backed platform subpaths remain app-owned.
Leaf-owned implementation plugins are different: NativeScript discovers their
real transitive dependencies (decision #51), so apps using `@octane-xplat/video`
or `@octane-xplat/pager` need not redeclare those plugins. `xplat doctor` walks
the app source and reachable local workspace packages, identifies framework
imports, and compares required peer metadata with the app's direct
dependencies. It does not require plugins for optional UI subpaths across every
target; apps that import those subpaths declare their plugins directly. Missing
required peer declarations are warnings, not a hard failure, because some
native capabilities are optional.

Drawer is exported from UI and uses its shared input owner and animation engine; neither the starter nor Drawer adds ui-drawer or gesturehandler. Other features may still need their own plugins. Keep explicit controls and disable Drawer gestures when content needs native horizontal scrolling. See the [Drawer ownership and qualification limits](../native-drawer.md).

```tsx
import { Drawer } from '@octane-xplat/ui'

export function Example() {
  return <Drawer isGestureEnabled={false} main={null} drawer={null} />
}
```

### Editor diagnostics and typecheck authority

Semantic checking uses the installed TypeScript 7 compiler and native language
server with the TSRX content mapper. The OXC editor server is a parser/linter,
not the TypeScript semantic checker. Follow [platform typechecking](../platform-typechecking.md)
for discoverable solution references, default shared-file context, transitive SDK
checks, and the distinction between LSP evidence and actual editor evidence.

## Version pinning matrix (hard requirement)

| Pin                                                                    | Constraint                                                                                          |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `octane`                                                               | single copy per app — dedupe via package-manager `resolutions`/overrides                            |
| `@octanejs/vite-plugin`                                                | declares the `octane` range it compiles for (`@octanejs/vite-plugin@0.7.3` ↔ octane `^0.28.0`) — must bracket the app's octane |
| `@octane-xplat/nativescript-octane`                                       | peer `octane >=0.16.3 <1`; `@nativescript/core >=9.1.0`; `@octane-xplat/nativescript-masonkit >=1.0.0-beta.126 <2` |
| `@nativescript/core`, runtimes (`ios`/`android`), `@nativescript/vite` | NS 9.1+ for HTTP ESM dev boot                                                                       |
| Node                                                                   | `>= 22.22.2` for published Octane packages                                                          |

Expect churn: octane is beta, the NS port is days old. Pin exact versions, bump
deliberately. The escape hatch is `patchedDependencies` — the canonical
set lives in `packages/cli/patches/` (manifest.json + `.patch` files), the
root `package.json` registers it directly, and `bun run sync:patches` /
`bun run check:patches` keep the generated starter patch copies and create
template yaml in sync. Scaffolds materialize patches from files shipped in the
creator; existing apps materialize patches with
`xplat patches apply` and verify with `xplat patches check` / `xplat doctor`.

```sh
bun run sync:patches
bun run check:patches
bun run xplat patches apply
bun run xplat patches check
```

When a workspace package's dependency declarations change, resync with
`bun install --lockfile-only`; do not hand-edit the lockfile entry. The
`packages/lint` lockfile entry is the canary for this rule because its `@tsrx/core`
and `oxlint` entries must stay aligned with the published package. The
workspace installs published `octane@0.28.0` with the canonical patch set;
fresh clones and worktrees can use `bun install --frozen-lockfile` without
the gitignored `research/` directory.

## Shared packages publish model

Runtime packages publish authored `.ts`, `.tsx`, and `.tsrx` files. Workspace
and published exports use the same source paths; the app's Octane integration
selects platform files and compiles them with the app's renderer, runtime,
and development or production settings. This follows [Octane's source-package
contract](https://octanejs.dev/docs/publishing-libraries).

Public type conditions still select `.d.ts` entry points. Type checking a
consumer follows the declaration graph; it does not compile the package's
implementation. Keep source and declaration targets separate:

```json
{
  "exports": {
    ".": {
      "web": {
        "types": "./types/generated/index.web.d.ts",
        "default": "./src/index.web.ts"
      },
      "types": "./types/generated/index.d.ts",
      "default": "./src/index.ts"
    }
  },
  "files": ["src", "types"]
}
```

Packages need no per-platform JavaScript build. `prepack` generates and checks
declarations; embedded editor browser documents retain `build:assets`.
`nano-icons` builds its Node font CLI, and `workshop` builds its Node-loaded
configuration helpers. Bamboo builds all its configuration and Vite exports;
Lingui builds its Node-only extractor while keeping its runtime export as source.
UI builds only its Node-consumed parity contracts and check helpers. Include every
source module, imported asset, and NativeScript platform file in the tarball.
The native preset matches installed Octane sources as well as app and linked
workspace files, so consumers need no package-specific renderer rules.

```sh
bun run build:packages # declarations, Node tooling, and required assets
cd packages/ui && bun pm pack --destination /tmp/octane-pack-check
```

Node-loaded exports must resolve to JavaScript, including their local import
graph. [Node refuses TypeScript stripping under `node_modules`](https://nodejs.org/api/typescript.html#type-stripping-in-dependencies).
This applies even when the app's own `.mts` config can execute directly.
NativeScript CLI 9.1.1 invokes Vite with `build --config=<path>` and does not
select another config loader ([source](https://github.com/NativeScript/nativescript-cli/blob/9.1.1/lib/services/bundler/bundler-compiler-service.ts)).
Vite's bundled config can still externalize installed dependencies; switching
loaders is not a substitute for publishing executable Node entry points.

The [Bamboo packed check](../../../packages/bamboo/tests/packed-consumer.mts)
installs real tarballs outside the workspace and checks plain Node imports plus
Vite 8.3.0 config loading with `bundle`, `native`, and `runner`. The
[Lingui packed check](../../../packages/lingui/tests/packed-consumer.mts) checks
a plain Node extractor import and actual catalog extraction with authored TSRX
origins. The [UI packed check](../../../packages/ui/tests/packed-consumer.mts)
loads parity helpers directly with Node from the unpacked tarball under
`node_modules`. These are host-tooling checks, not iOS packaging or launch evidence.
The published Bamboo 0.16.0 error was reproduced with Vite 8.3.0 on Node 26.10.0;
its connection to a previously missing native bundle remains unproven.

```sh
bun run turbo run test:packed --filter=@octane-xplat/bamboo
bun run turbo run test:packed --filter=@octane-xplat/lingui
bun run turbo run test:packed --filter=@octane-xplat/ui
```

**Types:** the classic TS 5.9 `tsrx-tsc` path can emit ordinary `.d.ts`
files from `.tsrx` sources. It preserves explicit `.tsrx` module specifiers,
however, so raw output is not directly consumable without tsrx-aware module
resolution. `tsrx-typegen` runs that declaration emit with the package's own
compiler config and rewrites source extensions to the package's JavaScript
extensions. Generated declarations live in a dedicated output directory and
`--check` detects stale output without touching handwritten types.

```sh
bun run turbo run typegen --filter=@octane-xplat/ui
cd packages/ui && bunx tsrx-typegen --check
```

### Develop against generated declarations

Generated declarations are build artifacts and are ignored by Git, oxlint,
and oxfmt. Handwritten entry declarations and explicit overrides remain
tracked source. The npm packages include the generated files through their
`files` lists; consumers do not need to run the declaration compiler.

In this repository, a fresh `bun install` runs `bun run typegen` after dependencies are
installed. It generates declarations in workspace dependency order before
editors or linked apps resolve them. If installation used `--ignore-scripts`,
run `bun run typegen` explicitly before checking or developing a consumer. Use
the same command after cleaning generated files.

```sh
bun run typegen
```

A checkout updated from before the ownership manifest may hold ignored
declarations the generator cannot prove it owns; its refusal names the
recovery — preserve `types/generated` aside and regenerate. See
[Recovering pre-manifest output on upgrade](../../../docs/packages/package-tsrx-typegen.md#recovering-pre-manifest-output-on-upgrade).

Interactive `xplat dev` sessions in this repository also spawn a declaration
watcher as a `[types]`-tagged child — `turbo watch typegen` run from the
nearest workspace root whose `turbo.json` declares the task. It reruns the
changed package's typegen and its dependents after source, handwritten type,
or compiler configuration edits. Spawned/CI dev runs (non-TTY stdout) get the
targets alone. For an editor-only session or an app linked to this checkout,
keep this command running in the framework repository:

```sh
bun run typegen:watch
```

A compiler error is reported while the watcher keeps running; generated files
retain the last successful output until the source is fixed. Restart the
watcher after adding a workspace package or changing its dependency graph.

CI generates declarations before consumer typechecks, validates UI's packed
declaration graph, and checks GIF with plain TypeScript consumers. UI's
packed consumer runs web, native, and macOS targets in Bundler and NodeNext
modes with the create template's per-target `moduleSuffixes`,
`customConditions`, ambient `types`, and `skipLibCheck` — suffixless
`./Icon.js`-style references inside the shared declarations resolve to
`.web`/`.mobile`/`.ios`/`.android` variants only under those suffixes, and
third-party NativeScript ambient declarations carry upstream lib conflicts
that make `skipLibCheck: false` unsupported for consumers.
Declaration-producing packages
run `typegen` from `prepack`, so both packing and publication regenerate
output. To prepare one package's types, run
`bun run turbo run typegen --filter=<package-name>` after workspace setup.

```sh
bun run turbo run typegen --filter=@octane-xplat/ui
cd packages/ui && bun run pack:check
```

### Declaration compiler support

`@octane-xplat/ui` now generates declarations for its web, native, Linux, and
iOS/Android subpath entrypoints. Its AppKit root entrypoint keeps an explicit
declaration because that renderer uses separate JSX types; it now references
the generated shared props, and stale `Pager`/`Video` entries were removed
because those components ship from separate leaf packages. This adopts the
same flow the GIF leaf proved in a packed consumer. TS 7 content-mapper
declaration emit used to name output `Component.d.tsrx.ts` and keep `.tsrx`
imports ([TS#64053](https://github.com/microsoft/TypeScript/issues/64053));
[TS#64581](https://github.com/microsoft/TypeScript/pull/64581) fixed it. Verified on
7.1.0-beta: a `contentMappers` entry with
`"outputExtensions": { ".tsrx": ".js" }` (plus
`rewriteRelativeImportExtensions: true`) emits `Component.d.ts` and rewrites
`./Component.tsrx` imports to `./Component.js`; the key is accepted by the
binary though the bundled tsconfig schema does not list it. `tsrx-typegen`
emit now uses exactly this native path (`outputExtensions` per mapper entry);
`typescript-classic` remains only for syntax work and `--pack-check`.
Older output such as `Component.d.tsrx.ts` can still be present beside source.
Typegen and `--pack-check` exclude those declaration sidecars from runtime
wildcards and emit from `Component.tsrx`.

Packages with `tsrx-typegen.json` can run `tsrx-typegen --pack-check` as a hard
publication gate. It checks every target's generated output, packs a temporary
tarball with lifecycle scripts disabled, validates both workspace and
`publishConfig` export paths against the packed files, compares runtime and
declaration value exports, and checks declaration references and dependencies.
Put the gate in `prepack` after declaration and asset generation so packing and publish use
the same package contents. `xplat doctor`, when invoked at a configured package
root, runs that gate and exits nonzero on failure. A plain TypeScript consumer
fixture remains necessary to check inferred props and module-resolution modes;
the pack gate validates the declaration graph, not every semantic contract.

```sh
cd packages/ui && bun run pack:check
```

Every publishable package that ships declarations runs `--pack-check` in
`prepack`. Leaves that emit declarations through plain `tsc`
(`tsconfig.types.json` + committed or generated `types/` output) or publish
handwritten per-platform declarations declare a target with `"emit": false` —
`--pack-check` skips their generation/freshness phase and only validates the
packed package. Such packages must still give every code export branch a
`types` condition (workspace `exports` point at real `.d.ts` files so the
graph is verifiable without building). Handwritten JSX component declarations
use the consumer-facing call signature, matching generated declarations:

```ts
import type { MaterialDropdownProps } from '@octane-xplat/picker/android'

export declare function MaterialDropdown(props: MaterialDropdownProps): unknown
```

`UniversalComponent` describes the compiled renderer's additional context
argument; exposing that required argument rejects ordinary JSX consumers.
Check handwritten component types with the package's `test:packed` fixture.

Source-published leaves
(`@octane-xplat/files`, `media`, `biometrics`, `geolocation`,
`sqlite`) ship no declarations at all —
their `exports` resolve `.ts` sources, which a plain bundler-mode
packed-consumer typecheck covers instead of `--pack-check` (the extensionless
specifiers inside shipped sources cannot satisfy NodeNext, and `pack-check`
has no declaration files to verify). `@octane-xplat/platform` is the same
source-published shape plus `.tsrx` entries under its `./*` wildcard, which
pack-check cannot model as declarations.

`@octane-xplat/notifications` now ships a macOS declaration entry and generated
shared types, checked in both Bundler and NodeNext modes; its web/mobile entries
remain source-published.

`@octane-xplat/secure-storage` additionally ships a macOS declaration entry, checked
with strict Bundler and NodeNext consumers. Its other targets retain source typing.

`@octane-xplat/gif` is the first leaf package using this flow. Its web and
NativeScript declarations are generated and checked from a packed consumer in
Bundler and NodeNext modes with `skipLibCheck: false`. The UI consumer fixture
checks both workspace and publish export maps in those modes; NativeScript's
third-party ambient declarations require `skipLibCheck: true` in its temporary
consumer, while package export paths and declaration closure remain checked by
`--pack-check`. The component and service leaves carry the same harness in
`tests/packed-consumer.mts` — `bun run test:packed` runs every package's packed
consumer and `bun run check:pack` runs every pack-check.

```sh
bun run test:packed
bun run check:pack
```

## TS configs

`tsconfig.base.json` + one `tsconfig.envs.json` manifest per package/app —
`environments.<env>` declares each target's file set; shared presets supply
`jsxImportSource`/`moduleSuffixes`/ambient types (`@nativescript/types`
scoped to native). `tsc --runExternalCode --noEmit` per target in CI via
`scripts/typecheck.ts` / `xplat typecheck`.
See module-resolution.md for the suffix-typing strategy.

```sh
bun run turbo run typecheck --filter=@octane-xplat/web
bun run turbo run typecheck --filter=@octane-xplat/mobile
```

## Native app plumbing

- `nativescript.config.ts`, `App_Resources/` (icons, splash, fonts, strings,
  entitlements), `platforms/` generated — live in `apps/harness`.
- Xcode + Android SDK toolchains; CocoaPods via NS CLI. Signing/profiles per
  usual native workflow — CI needs macOS runners for iOS builds.
- Distribution: no EAS equivalent — `ns build ios --release` + fastlane or
  Xcode Cloud; Play: `ns build android --release` + Play publishing lane.
- OTA/updates: NS supports app-resource-level sync only — treat as later.

## Environment config

Per-target `import.meta.env` defines (`__PLATFORM__`, dev/prod). Keep the
`.env` story boring: `.env` shared, `.env.web`/`.env.native` overrides; never
ship secrets into either bundle (native bundles are inspectable like web).

## Bundle contents (verified on iOS prod + dev)

- **Production (`ns build ios`)**: `vendor.mjs` contains zero DOM octane
  modules — no `dom-bindings`, `dom-stage`, `dom-tables`, `hydration/*`,
  `server-rpc-*`, `runtime.js`. Compiled `.tsrx` references
  `@octane-xplat/nativescript-octane` → `octane/universal/native` only, so
  tree-shaking works. The one `document.createElement` in vendor.mjs is a
  `WKUserScript` string literal inside `@nativescript/core`'s WebView impl.
- **Dev (`deps-bundle-ios-*.mjs`)**: eagerly vendors every `package.json`
  dep root + the persisted boot closure → `octane/dist/index.js` (full DOM
  graph: 86 modules incl. `runtime.js`, `dom-*`, `hydration/*`) ships to
  the device. Wasteful but dev-only; the vendor collector resolves package
  roots so it can't be excluded per-module. `resolve.alias` maps bare
  `'octane'` → `'octane/universal/native'` in the native app config so any
  uncompiled import lands on the lean entry. Reported:
  [NativeScript/NativeScript#11440](https://github.com/NativeScript/NativeScript/issues/11440).
- **Upstream gap — `resolve.alias` never reached the NativeScript esbuild
  passes.** The bundler's own plugin set hardcodes a redirect for `octane`
  (`ns-deps-bundle-octane-universal-alias`, still needed because octane is
  installed and must keep default resolution); our patch additionally
  replays the app's captured `resolve.alias` entries inside the deps-bundle
  and vendor-bundle passes for packages that are NOT installed
  (`createViteAliasEsbuildPlugin`, @rollup/plugin-alias semantics), routing
  `@octane-xplat/nativescript-masonkit` + subpaths to the app's installed
  `@octane-xplat/nativescript-mason-core` — the renderer patch can keep
  masonkit specifiers while iOS/Android build on core only. Without it the
  real masonkit package bundles and crashes at bootstrap
  (`org.nativescript.mason.masonkit.*` classes are absent by design — the
  host declares only mason-core). Windows stays on full MasonKit via the
  8.0.21 pin and is untouched.
- **Upstream gap — deps-bundle ESM classification is line-anchored**
  (octane-xplat#181, reported: NativeScript#11621). `ESM_SYNTAX_RE`
  required `import`/`export` at a line
  start, so a minified `.js` chunk (`...;export{mt as g};`) classified as
  opaque CJS and the `/ns/m` shim dropped every named export — startup died
  in the host ESM linker before App mounted. `export * from`/`export * as`
  scanning carried the same line-start assumption, and the naive unanchored
  fix would false-positive on `export`/`import` text inside strings,
  comments, regexes, `$export` identifiers, and `obj.import`/`obj.export`
  members. Our patch runs all export detection on a `maskJsComments(code,
  true)` copy that blanks comment and string/template/regex interiors
  (positions preserved — the star-re-export specifier is read back from the
  original text) and fixes `maskJsComments`' latent template `${}` desync
  (nested literals flipped string state and masked real code). CJS files
  embedding ESM-looking text stay CJS.
- **Upstream gap — cancelled dynamic imports surface as fatal unhandled
  rejections** (octane-xplat#188). `ns:module` `invalidateModules` deliberately
  rejects every pending dynamic `import()` waiter of an evicted module with a
  plain `Error` reading `Module invalidated during dev reload: <url>` (iOS
  `RejectResolversForInvalidation`; Android shares the path). A whole-graph
  eviction — `requestFullReload`/`jsFullReload` in `hot-context.js`, which the
  vite-octane strategy reaches via `requestGraphReload`/`applyUnqueuedChanges`
  — orphans every in-flight app `import()`: an entry's `void import(...)`
  issued after `Application.run` has no catch site, so the runtime's
  unhandled-rejection pipeline reports the deliberate cancellation as fatal.
  The runtime dispatches a cancelable `unhandledrejection` event on
  `globalThis` (docs/error-handling.md), so our patch has `installNsHotRegistry`
  install a filter that `preventDefault()`s only that exact reason —
  deliberate machinery cancellations — while fetch errors, evaluation throws,
  and missing modules report unchanged. Runtimes without the event skip the
  install and keep prior behavior.
- **Limitation — first boot serves vendored packages per-module and
  rewrites their vendor imports into runtime registry requires.** With no
  boot recording there is no deps bundle, so `/ns/m/node_modules/<pkg>`
  serves the package's own transformed module. Two layers then break.
  First, `ensureNativeScriptModuleBindings` canonicalizes a
  package-internal sibling import (e.g. gesturehandler's
  `./gesturehandler.common`) through `findVendorPrefix`/`isFileDistSubpath`
  to the package ROOT, so named imports become `__nsPick(vendorRoot, …)` →
  `undefined` (`TypeError: Class extends value undefined`). Second, even
  with the concrete file served, its imports of OTHER vendored plugins are
  emitted as `__nsVendorRequire` registry lookups, which evaluate the
  importer before the vendored module has run — vendor.mjs's static-import
  order puts the vendored module later — so a default-unwrap yields
  `#<Object>` instead of the class (`Class extends value #<Object>` in
  gesturehandler.common's `extends Observable`). Because the crash kills
  bootstrap, no boot recording is ever written, so the app can never
  recover. Upstream fixed the collapse only for worker realms
  (`vendorImportsAsHttp`). Our patch passes the importer id and the
  served-request library classification into
  `ensureNativeScriptModuleBindings` (`importerId`, `importerIsLibrary`)
  and, when the importer is library code, emits every non-core vendor
  import as a static `/ns/m/node_modules/<canonical>` import —
  `resolvePackageInternalVendorFileSpecifier` keeps package-internal
  non-entry files on their concrete subpath. App-source imports and
  deps-bundle behavior are unchanged.
- **Limitation — pnpm virtual-store `/@fs` URLs split module identity.** A
  `/@fs/<abs>` specifier into `node_modules/.pnpm/<store>/node_modules/<pkg>`
  served under that store spelling while the vendor route serves the same
  package at `/ns/m/node_modules/<pkg>`. Two URL spellings evaluate two
  copies of the package's modules. On Android first boot,
  `@octane-xplat/nativescript-octane`'s `elements.js` evaluated twice:
  `registerElement('svgview', …)` landed in the store copy's registry while
  the driver consulted the canonical copy's and threw
  `<svgview> is not a registered element`, so the root Page never rendered
  and every route commit failed `Native Frame did not become ready`. Our
  patch canonicalizes inside `rewriteFsAbsoluteToNsM`: when the absolute
  path's last `/node_modules/` yields `<pkg>/<sub>`, it resolves
  `<pkg>/package.json` from the project root (with the manifest-collect
  `resolve.paths` fallback for `exports` maps that hide `./package.json`)
  and emits `/ns/m/node_modules/<pkg>/<sub>` only when both realpaths
  match, so two genuinely different installs are never aliased. Decisions
  memoize per store package directory.

## TSRX language spec

The canonical syntax reference is the tsrx spec
([github.com/tsrx-org/tsrx](https://github.com/tsrx-org/tsrx); the site is tsrx.dev). Notable rules
that affect our leaves:

- `@{…}` bodies: setup statements first, then **exactly one output node**
  (element, fragment, or `@if`/`@for`/`@try` control flow). Text, bare
  `{expr}` containers, and siblings all need a `<>` wrapper — a bare
  `{expr}` tail silently renders nothing (no diagnostic).
- `@for` supports `index i; key item.id` and an `@empty {}` fallback.
  `key` is optional upstream as of `universal-for-optional-key` (unreleased;
  octane ≤0.4.0 still requires it on universal targets): the DOM renderer
  falls back to `item.id ?? item` and universal targets fall back to a
  positional key — fine for static lists, but reorderable stateful rows
  should declare `key` so item state follows the item, not the slot.
- Octane dependency arrays are **compiler-inferred when omitted** —
  `useEffect(() => {…})` needs no `[]`.
- `module server {…}` blocks + `'server'` imports are DOM/SSR-only — never
  in shared or native files.

## Driver fixes shipped upstream in 0.2.1

All three driver fixes we reported upstream shipped in
`@nativescript-community/octane@0.2.1`; those original local fixes were
removed. A separate retained patch is described below:

1. **Managed listview cells** — `renderItem` on `<listview>` makes the driver
   own `itemTemplate`/`itemLoading`: per-cell `ContentView` + universal root,
   identity-skip rebinds, unmount on release (upstreamed in 0.2.1).
   Upstream's shape is `renderItem`-driven (not our items-splice adapter) —
   `list-view.ts` is the reference.
2. **Prop-write echo suppression** — driver mutes `<prop>Change` during its
   own write via a per-node `muted` set (upstreamed in 0.2.1).
3. **Default renderer validation** — `forbiddenGlobals`/`forbiddenImports`
   ship on `nativeScriptRenderer`, mergeable via
   `nativeScriptRenderers({validation})` (upstreamed in 0.2.1).

**New invariant — one driver copy per app.** Invariant 3 (one `octane`)
applies equally to `@octane-xplat/nativescript-octane`: the 0.2.0→0.2.1 bump
left `packages/*` devDeps at 0.2.0, so the bundle embedded TWO drivers and
whichever copy created a root owns its prop application — `renderItem`
silently took the old driver's plain `view[name]=` path (no cells, no echo
mute). Symptom: `lv.itemTemplate` undefined + `hasListeners('itemLoading')`
false while `lv.renderItem` held the function. Keep all workspace pins on
the same version; the peer range in `packages/ui` is the contract.

### Retained driver patch

`packages/nativescript-octane/src/driver.ts` skips
`undefined` prop writes in the driver's `setProp` — NativeScript native
setters coerce it (e.g. `editable` → `ios.userInteractionEnabled = NO`),
leaving dead UI that still has its JS listeners. The root applies it through
the root `package.json` `patchedDependencies`; downstream apps can materialize
it with `xplat patches apply`. The patch manifest records its scope and drop
condition.

```sh
bun run xplat patches apply
bun run xplat patches check
```

## CI shape

### Generic packed declaration checks

The generic checker requires paired runtime and type exports. Type-only
facades and Node tooling with mixed export formats keep their package-specific
consumer checks. Updates' consumer test also validates its untyped bootstrap
hook; fast CI runs that test explicitly instead of hiding it behind
`pack:check`.

The 2026-10-21 script audit also tried the generic gate on Lottie. It rejected
`src/native-elements.d.ts` because its vendored Lottie reference resolves to
implementation source. Lottie retains its existing packed-consumer test;
its declaration graph needs repair before it can join the generic gate.
This is packed-source evidence, not native runtime qualification.

```sh
bun run check:pack
bun run turbo run test:packed --filter=@octane-xplat/updates
```

### Release lanes

`.github/workflows/ci.yml` gates on push and PR. The `checks` job runs
code lint, repository integrity checks, web/mobile typechecks, Node and
object-driver tests, package preparation and integrity checks, optional adapter
typechecks, and the quick packed web starter gate. The CLI tests run once in
the Turbo package graph. CSS blocks this job; recipe/link hygiene has a separate
PR-only job. The local Silo decision check stays outside CI.

Browser coverage runs locally through each package's `test:e2e`/`test:browser`
turbo task (`bun run turbo run test:e2e test:browser`). CI excludes the visual
browser package, browser downloads, and device execution.
Stable CI adds non-browser packed consumers and native compilation. The
[release guide](../releases.md) owns the current gate list. Repository and
consumer lint share `packages/lint`; `xplat/no-dom-globals` replaces the retired
standalone DOM regex sweep.

`scripts/verify-consumer.ts` (`check:consumer`) is the release-path
verification: it `bun pm pack`s every publishable package, scaffolds app and
library starters through the PACKED `create-octane-xplat` bin, rewrites the
consumer's `@octane-xplat/*` specifiers (dependencies, devDependencies, and
root override policy) to `file:` tarballs, `bun install`s outside the
workspace, and runs the consumer's own lint/typecheck/build/doctor. Flags:
`--quick`, `--no-build`, `--smoke web`, `--native ios,android`,
`--native-build-only`, `--smoke-ios`,
`--test-ios`, `--test-android`, `--keep`, `--package-manager bun|pnpm`;
env: `VERIFY_CONSUMER_DIR`, `VERIFY_ANDROID_DEVICE`, `VERIFY_IOS_DEVICE`,
`XPLAT_WEB_BROWSERS`, `PLAYWRIGHT_REQUIRED`. A `--native` target additionally
runs `ns build <platform>` inside the consumer; `--smoke-ios` boots an iPhone
sim and `simctl install`/`launch`es the debug `.app`, failing on crash or
JS-error log output; `--test-ios`/`--test-android` run the scaffolded
on-device suite on an explicitly selected booted device. These produce
debug/simulator artifacts — build-check and runtime-boot evidence, not
signed store distribution.

```sh
bun run check:consumer --no-build --smoke web
```

The nightly `--quick` path installs a packed web starter, consumes its
declarations with plain TypeScript, and checks Vite dev/prod compilation. It
skips native enablement and the full app/library journey. `--no-build` reuses
prepared package outputs without rerunning prepack in either mode; run package
preparation and `check:pack` before it:

```sh
bun run turbo run build:go --filter=@octane-xplat/cli
bun run build:packages
bun run check:pack
bun run turbo run test:packed --filter=@octane-xplat/updates
bun run check:consumer --no-build --quick
```

The `native-ios` (macos-latest) and `native-android` (ubuntu-latest with Temurin
JDK 21) jobs in `stable.yml` pass `--native-build-only` to skip the full starter
workflow and compile the selected target. Both wrap their run in
`scripts/with-target-lock.ts <target>` — a per-target advisory lock under
`$TMPDIR/octane-xplat-target-locks/` that serializes native builds and
simulator/device use across concurrent worktrees and sessions on a shared
host. `scripts/with-native-target-lock.py` (fail-fast) and
`apps/harness/scripts/check-navigation.py` contend on the same
`<target>.lock` directory protocol through `scripts/native_target_lock.py`,
so Python and Node callers mutually exclude on a target.
`XPLAT_NATIVE_LOCK_DIR` redirects the lock root for all of them. Android
has no emulator runtime smoke yet.

Each workflow's `evidence` job writes `ci-evidence.json` and uploads it as
`ci-evidence-ci-<sha>` for the `ci` track or `ci-evidence-stable-<tree>` for
`stable`. Required jobs live in
`scripts/release-channel.ts`: `ci` requires fast `checks`; `stable` requires
the non-browser packed consumers and both native build jobs on the
`release/lockstep` pull request. Stable evidence records the tested SHA and its tree so a merge
commit with an identical tree reuses the PR's qualification.

`release-pr.yml` rebuilds the draft release PR on every `main` push; merging
it makes `release.yml` publish once `main` CI is green — immediately when the
merged tree already carried stable evidence, otherwise after the inline
`qualify` run of `stable.yml`. Nightlies publish on a daily schedule when
`scripts/release-nightly.ts` finds publishable changes since the published
dist-tag. The gate verifies artifact identity, workflow provenance, and
latest job results through GitHub.
See [release gates](../releases.md) for the coverage boundary and local commands.
The tsrx-typegen sync step skips when
`TESTED_SHA..origin/main` contains any non-release-bot commit — a moved main
ships nothing untested, and the newer CI run releases instead.
`bun run check:consumer` can run the same packed-consumer path locally before
pushing.

## Temporary native virtual stylesheet patch (NativeScript #11551)

The canonical `@nativescript/vite@8.0.20` patch repairs plugin-provided virtual
stylesheet delivery in HTTP dev, including Bamboo 1.56.2. Upstream
[NativeScript #11551](https://github.com/NativeScript/NativeScript/issues/11551)
tracks the limitation. Published 8.0.20 source still
contains the broad virtual-import removal and virtual-response shortcut.
This record describes HTTP and host-executed registration evidence, not device
layout qualification.

Several stages need to agree: the AST normalizer and later import sanitizer
preserve stylesheet imports while retaining browser-helper filtering; the
rewriter routes their URLs through `/ns/m`; that route decodes Vite's virtual
ID and compiles CSS before its generic virtual-module shortcut. A bare
stylesheet request returns JavaScript calling `__NS_REGISTER_CSS__`, with a
pending-registration fallback. Compilation failures return HTTP 500 rather
than raw CSS or DOM injection JavaScript.

The framework's native CSS adapter now processes Bamboo during dev, after its
load-time validation. Build handling still defers Bamboo until emitted assets,
after Bamboo's output validation. The existing platform filter, `px` to `dip`
conversion, letter-spacing normalization, and layer unwrapping remain in use.
This patch does not change core cascade-layer support or diagnose app-specific
safe-area/overflow behavior.

Native HTTP loading also transforms the canonical virtual stylesheet to retain
its watch edges and CSS HMR boundary, then uses `?inline` for the registered
text. The WebSocket bridge maps Vite virtual stylesheet updates (raw null IDs
or encoded URLs) to `ns:css-updates`. Those fetch adapted text from the same
`/ns/m` compiler with `direct=1` and retain the initial registration tag. An
empty sheet becomes a harmless comment so the existing tagged remove/add
client path clears deleted rules without replacing global `app.css`.

`packages/cli/test/vite-virtual-css.test.mts` starts real Vite HTTP serving with
the installed NativeScript route and a minimal virtual CSS plugin. It checks
imports, registration JavaScript, queued registration, native units/platform
filtering/layer conversion, Vite reload payloads, adapted HMR responses, the
actual client handler's tagged replacement with a host API double, empty
sheets, ordinary file CSS updates, compilation failure, and build deferral.
Virtual reload coverage invalidates only the canonical sheet while retaining
NativeScript's 60-second transform cache: native CSS compilation bypasses that
extra cache and invalidates the inline sibling so plugin-only reloads cannot
serve stale rules.
Bamboo's existing platform build test also checks generated sheets. These
checks do not establish `/ns-hmr` device transport or measured native bounds.
No Android device was available. A full frozen install failed on the existing
`@nativescript-community/octane@0.2.5` patch, including with an isolated store;
focused CLI/Bamboo installs succeeded. Native device smoke and dependent
package checks remain unqualified until that baseline install issue is resolved.

Distribution follows the existing patch manifest: copies ship in
`@octane-xplat/cli`; starter yaml and the root lockfile
are synchronized. Existing apps adopt a future framework release's canonical
patch through the normal upgrade/patch workflow. No app-specific plugin or
Opals edit is required. No release was published for this change.

Remove these virtual-stylesheet hunks when a published NativeScript Vite
version preserves the imports, compiles virtual CSS into native registration,
and delivers tagged CSS HMR with these regressions passing. Keep the other
canonical patch hunks until their independent removal conditions are met.
