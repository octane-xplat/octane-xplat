# Probes and regression tests

Paths in code spans refer to the repository root. Read this reference when its
subject applies to your task; [AGENTS.md](../../AGENTS.md) is the entry point.

Use [single-case probing](probing.md) for platform investigations:
`bun run probe doctor` and `bun run probe run <case> --target <target> --watch`.
For Android emulator setup, device isolation, and verified host commands, use the
[Android lab log](android-lab.md).

Prefer an isolated case over editing the harness or running a full sweep just
to answer one question. Windows is excluded from this runner.

On shared test hosts, follow the [temporary-file convention](host-artifacts.md):
one disposable scratch tree per task, with implementation work and retained
evidence outside it. Reuse the host's persistent repository checkout between
runs; a new run folder does not require another clone or dependency tree.

## Node test sources

Write repository Node tests and their Node helpers as `.mts` files. Node runs
these sources directly with type stripping; keep imports explicit (`./helper.mts`)
and use erasable TypeScript syntax. The explicit ES-module suffix keeps Node
harnesses outside platform source `*.ts` globs. Apps with broader source includes
must exclude Node test runners explicitly. Keep `.mjs` inputs when a test
specifically exercises JavaScript module loading or a JavaScript-only fixture
runtime.
Update the owning workspace's test scripts and any snapshot file filters when
adding or moving test entrypoints. Runtime execution does not typecheck a test;
a file is checked only when its owning TypeScript configuration includes it.

## AppKit component tests

The UI's native test task has separate mobile and AppKit Vitest modes. Select
AppKit explicitly so unsuffixed imports use macOS leaves and `macos` package
conditions. The default mobile mode excludes the AppKit test patterns; those
cases remain owned by the AppKit command, not silently treated as passing.

```sh
XPLAT_UI_TEST_TARGET=macos bun run turbo run test:native --filter=@octane-xplat/ui -- src/input-number.macos.mobile.test.tsrx
```

The existing Node-test prelude still runs. Turbo may prepare dependency builds
and generated declarations; the target variable is declared in the UI task's
environment hash. Vitest cases use the object driver and cannot establish OS
input, AppKit layout, VoiceOver or packaged behavior. Omit the variable (or set
it to `mobile`) for the existing mobile Vitest suite. The configuration rejects
other values.

## Web browser end-to-end tests

The UI's web unit suite uses jsdom and runs in the normal `bun run test` and PR
checks. Run it alone through Turbo; the task prepares its declarations first.
These checks do not launch a browser or establish layout and OS input behavior.

```sh
bun run turbo run test --filter=@octane-xplat/ui
```

The UI layout suite measures real geometry for neutral wrappers, arbitrary
content slots, live display overrides and narrow scrolling pages. It captures
no images. Native commands need the selected existing device booted and the
applicable Goddard device/build reservation; the runner never creates devices.
Pass an adb serial for Android, rather than an AVD name.

```sh
bun run turbo run test:layout:web --filter=@octane-xplat/ui
bun run turbo run test:layout:macos --filter=@octane-xplat/ui
bun run turbo run test:layout:ios --filter=@octane-xplat/ui -- --device 91D40099-A056-497D-A572-ADDDFD6A8F23
bun run turbo run test:layout:android --filter=@octane-xplat/ui -- --device emulator-5556
```

## Manual end-to-end checks

Run browser journeys, native app launches, and device-runtime tests on a
developer machine or a reserved test host. CI runs unit and package checks
and builds the web starter. Stable CI adds the packed consumer suites that
run without a browser and builds the packed iOS and Android starter.
See [release gates](releases.md) for the automated evidence requirements.

Build the repository CLI before running the Playwright sweep. The packed
consumer checks use it to work with installed tarballs.

```sh
bun run turbo run build:go --filter=@octane-xplat/cli
bun run turbo run test:e2e --filter=@octane-xplat/verification
```

The command installs Playwright's browser binaries when needed, then runs the
web input/accessibility, SQLite worker, platform sheet, app smoke, optional
service, and packed-consumer browser checks. It does not install operating
system libraries; install Playwright's host dependencies if a local browser
cannot launch. The sweep includes the packed Web Host browser check. Run the
packed Workshop browser check and the full starter workflow separately:

```sh
bun run turbo run test:packed --filter=@octane-xplat/workshop
bun run check:consumer
```

The default `bun run test` skips the visual workspace. Run its browser suite
explicitly using the [visual test setup](../../tools/visual/README.md):

```sh
bun run turbo run test --filter=@octane-xplat/visual
```

To build and launch the packed iOS starter, reserve the build and device
resources and use the UDID of your selected, booted simulator:

```sh
VERIFY_IOS_DEVICE=DEVICE_UDID node scripts/with-target-lock.ts ios -- bun run check:consumer --native ios --smoke-ios
```

For simulated taps and text entry through the OS, use [Maestro](#mobile-end-to-end-tests-with-maestro).
Use [on-device Vitest](#on-device-unit-tests-ns-test-vitest) for component and
runtime behavior within the mobile harness.

Probes are temporary by default; keep task-specific cases in gitignored
`research/`. The runner in `tools/probe/` and `examples/probes/` are maintained tooling fixtures.
`bun run probe` remains the runner entry point. Its host-side tests run through `@octane-xplat/probe`’s `test` task, including
the Linux orchestration and evidence tests; running
those tests does not launch a device or qualify a platform.
Retain another probe only when it has an ongoing diagnostic purpose and a clear
owner. A retained probe is not automatically regression coverage.

When a probe establishes behavior we need to preserve, promote it into a
maintained test: focused unit/component tests for logic and component behavior,
targeted harness tests for platform integration and lifecycle behavior, and
harness sweeps for broad cross-platform coverage. Record the targets actually
run; handler dispatch does not prove OS input or hit-testing.

## Mobile end-to-end tests with Maestro

Recommend Maestro for Android/iOS journeys that must exercise OS input and
hit-testing. Use the [official guide](../../docs/testing/maestro.md) and maintained
`.maestro/counter.yaml` flow. A NativeScript Maestro plugin is not required.
Keep object-driver unit tests and synthesized probe dispatch for their own
contracts; they do not establish a Maestro pass.

```sh
bun run turbo run test:maestro --filter=@octane-xplat/maestro -- --target ios --device DEVICE_ID
bun run turbo run test:maestro --filter=@octane-xplat/maestro -- --target android --device DEVICE_ID
```

- Reserve host resources before native builds/device use when a broker is
  available. Acquire the full set once around the runner: native build slot
  plus the selected device's exclusive key and resident-device slot. Use
  already-running devices only when you own or are authorized to use them.
  The runner's repository target lock complements the host reservation.
- Use unique visible text first. Do not assume `ViewProps.id` maps to Maestro
  IDs on either OS. Shared `testID` is qualified separately from Maestro in
  [stable test names](../../docs/testing/test-identifiers.md).
  Preserve useful spoken accessibility labels.
- Arrange deterministic data; assert state before and after each action.
  Use condition waits, not fixed sleeps or optional assertions that hide
  failures. Never clear user-owned app data to make a flow pass.
- Prefer textual hierarchy and logs for debugging. Do not capture/open images
  without visual-analysis authorization when required by the user's rules.
  Maestro may produce failure images automatically; keep them uninspected.
- Report target, device, build artifact, command, assertions and exit status.
  Mark unavailable targets unverified. Source inspection, mock runner tests,
  and docs builds are not mobile runtime evidence. The initial smoke flow
  remains unqualified until Maestro passes on Android and iOS.
- Use `--output` to retain local run results. Collect JUnit/debug artifacts
  only under the project's data-sharing policy.

## Optional Argent checks

Use [the pinned nonvisual Argent recipe](../../docs/testing/argent.md) for
optional AI-agent browser/device control through MCP and local CLI replay.
Preserve spoken labels and roles; use shared `testID` only on documented hosts.
Discovery is not replay readiness, and Chromium DOM IDs take precedence.

## On-device unit tests (`ns test`, Vitest)

`apps/harness` runs `@nativescript/unit-test-runner` — Vitest orchestrates on
the host and a WebSocket bridge executes specs inside the real app runtime
(V8/JSC + native bridge + UI layer). `ns test <platform>` runs
`vitest run` with `NS_PLATFORM`/`NS_DEVICE`; the plugin launches
`ns run <platform> --no-hmr --env.unitTesting`.

Run the suite explicitly with your selected device. Prepare package builds and
routes first. Reserve build and device resources around the target test command.

```sh
bun run build:packages
bun run turbo run gen --filter=@octane-xplat/app
NODE_OPTIONS=--max-old-space-size=6144 node scripts/with-target-lock.ts ios -- bun run turbo run test:ios --filter=@octane-xplat/mobile --env-mode=loose -- --device DEVICE_UDID
node scripts/with-target-lock.ts android -- bun run turbo run test:android --filter=@octane-xplat/mobile --env-mode=loose -- --device DEVICE_SERIAL
```

- Specs live in `apps/harness/src/**/*.spec.{ts,tsx,tsrx}`; the test entry
  `src/test.ts` bundles them via `import.meta.glob` into the device registry.
  Keep the glob and `vitest.config.mts` `include` in sync — a spec the glob
  misses cannot load on device (the host reports "was not bundled").
  Rolldown's glob has no extglob `@(a|b)` support — use brace `{a,b}`.
- The `native` preset handles `--env.unitTesting`: it swaps the bundle
  entry to `src/test.ts` (the vite counterpart of the upstream webpack
  helper), aliases `vitest` imports to the device-safe shim, and injects
  `__NS_TEST_CONFIG__` (runner port). No per-app wiring is needed.
- Mount Xplat components with `mountXplat(Component, props?)` from
  `@octane-xplat/platform/testing` — it wraps `renderNativeScriptApp` +
  upstream `mount()`, auto-unmounts at test finish, and unmounts the
  previous root on re-mount (no leaked subscriptions/delayed work). The same
  module re-exports upstream `tap()`/`enterText()`/`waitUntil()` and adds
  `viewText`/`findByTestId` tree queries; dispatch through gesture observers
  proves the observer path, NOT OS hit-testing (that remains Maestro's lane).
- New apps include test setup by default:
  `src/test.ts`, `vitest.config.mts`, a starter `src/app.spec.tsrx`, the
  selected `test:ios`/`test:android` scripts, and runner devDeps from
  `packages/create/template/`. The iOS platform template
  already carries the scoped `NSAllowsLocalNetworking` ATS exception.
  `xplat add ios`/`android` also adds its matching test setup.
  `ns test android` shares the setup but is unverified (lane qualified on iOS
  only). Web testing is separate (`vitest.web.config.mts`, `*.web.test.*`)
  so DOM tests do not enter the device bundle.
- `node scripts/verify-consumer.ts --test-ios` runs the scaffolded suite in
  a packed consumer (boots/selects an iPhone sim, `VERIFY_IOS_DEVICE` pins a
  UDID) — exercises the packed cli overlay, packed platform `/testing`, and
  the consumer's App_Resources.
- `node scripts/verify-consumer.ts --test-android` requires
  `VERIFY_ANDROID_DEVICE` naming an already-booted, owned/authorized host and
  `adb` on PATH. Reserve `native_builds:1`, `resident_devices:1`, and
  `exclusive:["android:<AVD>"]` around the command. It uses a disposable app
  identity, resets only that identity on reuse, and verifies its process stops.
  This is a qualification command; configuration alone does not establish an
  Android pass. The mandatory all-package build/pack gates remain intact.
- `connectTimeout` in `vitest.config.mts` covers `ns run`'s native build on
  first run — cold builds exceed the 120s default.
- On Xcode installations without Simulator.app, boot the selected simulator
  with `xcrun simctl boot <udid>` before passing `--device <udid>` to
  `ns run ios`. `ios-sim-portable` 4.5.1
  (bundled in global CLI 9.1.1) cannot boot devices itself here.
  `xplat dev` and owned iOS session launches now prepare the selected simulator
  with `simctl boot` and `bootstatus -b` before invoking NativeScript, bypassing
  that upstream GUI dependency. Direct `ns run`/`ns test` still needs the
  manual pre-boot. Evidence: the selected partial Xcode has no Simulator.app;
  `ios-sim-portable`'s `startSimulator` constructs that path and calls `open`.
  The workaround applies only when simctl recognizes the selected device; it
  does not repair missing SDKs, runtimes, or a broken simctl installation.
  Remove it when NativeScript's simulator launcher no longer requires the GUI.
- iOS needs `NSAllowsLocalNetworking` (set in the harness Info.plist) for the
  loopback `ws://127.0.0.1` bridge; Android needs the scoped cleartext
  exception `ns test init` installs.
- Qualified on: unit-test-runner 5.0.0 + vitest 4.1.11 + @nativescript/core
  9.1.3 + @nativescript/vite 8.0.17 + CLI 9.1.1, iOS 27.0 simulator. The
  committed `it.fails` spec pins that failed assertions on device report as
  Vitest failures, not passes.

## NativeScript dev-server module transform (@nativescript/vite)

In HMR dev sessions the runtime fetches modules from `/ns/m/<vite-url>`,
rewritten by `hmr/server/process-code-for-device.js` (verified in
@nativescript/vite 8.0.17): injected preludes (`import.meta.hot`/`env`
assignments, require guard, vendor import rewrites to absolute device URLs)
shift device line numbers non-uniformly relative to Vite's transformed output,
and the served code carries no source map. Two consequences observed on a
physical Android device (OnePlus CPH2551, `xplat dev`):

- Bundler `define` entries arrive as module-scope `const` bindings, not
  `globalThis` properties — `globalThis.__XPLAT_DEV_BRIDGE__` is undefined on
  device even though the define is configured. Local workaround:
  `packages/platform/src/dev-bridge.ts` reads the bare identifier first.
- Dev-action failure stacks report `/ns/m/...` positions that no source map
  can resolve directly. Local workaround: `devBridge` (cli) fetches the
  device module, matches the frame line to the transformed code by trimmed
  line text (device uses spaces, Vite tabs), then applies Vite's map — an
  occasional ambiguous or short line stays raw. Workspace packages outside the
  app root arrive as `/ns/m/<workspace-relative path>`, so the resolver
  re-anchors them at the nearest ancestor holding the file and transforms the
  `/@fs/<abs>` form.

Revisit if upstream ships device-side source maps or a stable line mapping.

## Focused verification references

- [Sanity console](sanity-harness.md) — case definitions, isolated execution, evidence methods, retained baseline, and browser checks.

- [Release navigation](navigation-checks.md) — isolated web and native release checks.
- [Maestro smoke runner](maestro.md) — fixture, artifacts, and qualification limits.
- [Argent checks](argent.md) — stable-ID lifecycle regressions and dated target evidence.
- [Packed Android starter](android-starter-tests.md) — selected-host consumer test gate.
- [AppKit verification](appkit-verification.md) — layout, overlays, and packed-consumer scope.
- [iOS animation quality](../../tools/verification/animation-quality/README.md) — isolated Release fixture, real-input XCTest source, Instruments metrics, per-device baselines and evidence limits; excluded from lightweight PR CI.

## Public Text visibility regression

`apps/harness/src/tests/text-visibility.spec.tsrx` drives public signal-backed
inline/class visibility and compiler-owned conditional blocks in simple and
layered Screen/Grid layouts. It checks hidden slot retention, collapsed slot
removal, changed hidden text, fresh remount identity, parent resize, heartbeat
and public handler delivery. Native drawing-state assertions read the actual
UIView/layer or Android visibility; these are not inspected-pixel or OS-input
checks. A separate native Label control compares Mason hosting with a plain
NativeScript StackLayout. Keep the original imperative #45/#50 regressions.

Reserve the selected existing device and native build slot, boot that owned
device, then run the focused suite (no simulator cloning or parallel workers).
The task sets `XPLAT_TEXT_VISIBILITY_TESTS=1`; Android skips Google Services
configuration for this UI-only suite, allowing a separate test app id without
editing service credentials. It does not qualify Firebase integration:

```sh
NS_PLATFORM=ios NS_DEVICE=DEVICE_UDID bun run turbo run test:visibility --filter=@octane-xplat/mobile
NS_PLATFORM=android NS_DEVICE=DEVICE_ID bun run turbo run test:visibility --filter=@octane-xplat/mobile -- --exclude src/tests/collapsed-text.spec.tsrx
```

The Android command selects the public suite; the legacy #45/#50 cases are
iOS-only.

The focused public web Text test runs through the UI `test` task with
`src/components/content/text-visibility.web.test.tsrx`. It checks DOM styles,
content and conditional identity under jsdom, not browser geometry. Web removal
uses explicit `display:none`; CSS `visibility:collapse` is layout-dependent.

## Gesture owner checks

Compiled native component fixtures that exercise the real owner use
`packages/ui/tests/native-gesture-surface.ts` with the object driver. Its
surface supplies declared logical bounds, not native hit testing. Deliver
normalized contact frames through `dispatchFixtureContacts`; SDK semantic
activation stays on `createNativeGestureContainer`'s separate tap channel.
This preserves press/drag/cancellation behavior without forging UITouch or
MotionEvent objects, and does not establish OS recognition or coordinate conversion.

```ts
const container = createNativeGestureContainer()
const root = createUniversalRoot(container, createNativeGestureDriver(container))
// Mock only the native-surface module, then mount the actual shared components.
```

The shared gesture system has three focused checks. Run the state-machine
and web-adapter unit cases, the native bridge and compiled hook/object-driver
cases, and browser input separately from device qualification:

```sh
bun run turbo run test --filter=@octane-xplat/ui -- src/gestures
bun run turbo run test:gestures:native --filter=@octane-xplat/ui
bun run turbo run test:gestures:web --filter=@octane-xplat/probe
bun run turbo run test:gestures:web --filter=@octane-xplat/probe -- --packed
```

The browser task launches existing Chromium, Firefox and WebKit installations,
uses mouse/keyboard/wheel input, and deliberately invokes virtual clicks and
releases pointer capture through browser APIs. It covers scoped input leases
and managed viewport reservations without claiming touch momentum suspension.
It does not capture images, install engines, or simulate native
devices. It remains a local qualification task outside the lightweight PR gate.
The browser fixture mounts public components and Motion. `--packed` copies both
package tarballs into an isolated consumer, reports their SHA-256 hashes, and
keeps the UI/Motion runtime off source aliases. It covers host/parent scale
without changing the public pan coordinate contract. Device fixtures under
`packages/ui/tests/fixtures/gesture-*` use public hooks and props; they wait for
real external input and record text telemetry. A pinch finish can precede the
last physical finger lift: wait for pointerCount$ to reach zero instead of
assuming a fixed timer proves an empty cohort. Native scroll suspension,
touchscreens, accessibility services and packed consumers require their own
qualifications. Keep source-linked input evidence distinct from packed-runtime
input evidence; ordinary packed declaration/build checks prove neither.

## Verification assertions

Keep checks that catch a consequential regression independently: public type
inference and misuse, packed export/declaration resolution, platform isolation,
behavior and resource ownership. Test current contracts rather than retaining
lists of names removed by past migrations. A negative type test is useful when
it prevents a real misuse, such as synchronous `pressAction`, erased query
inference, or access through an opaque host ref.

Prefer observable results over source spelling. Source checks remain useful for
packaged bytes and platform boundaries when those are the contract; they do not
prove runtime behavior. When both variants already run the same behavior cases,
requiring identical implementation text adds no behavioral evidence. Run shared
regressions through their owning Turbo task rather than a second wrapper.

## Shared page geometry

UI owns a nonvisual suite using one app identity and the same theme imports and fixture CSS on
Chromium and native hosts. It checks SafeArea block flow and class/style flex
overrides, measures narrow page/card/text/control bounds,
scrolls the real viewport through its portable handle, and preserves intentional
wide content with inline/both-axis scrolling. Content slots also check inline
dialog close/reopen and list resizing without replacing child hosts. The macOS
suite observes a viewport and its growing document with two `useMeasure$`
calls, checks that the measurements agree with the native scroll range, and
compares the document position after a programmatic scroll. Standalone
fixtures remain available for diagnosis. The suite runs outside the PR gate:

```sh
bun run turbo run test:layout:web --filter=@octane-xplat/ui
bun run turbo run test:layout:macos --filter=@octane-xplat/ui
bun run turbo run test:layout:ios --filter=@octane-xplat/ui -- --device DEVICE_UDID
bun run turbo run test:layout:android --filter=@octane-xplat/ui -- --device DEVICE_SERIAL
```

Native runs require the host resource reservation and an authorized existing
device. The probe host supplies a LAN coordinator for physical iOS and isolates
its app identity from consumer apps. These checks establish geometry and
programmatic scroll behavior, not OS hit-testing or painted pixel parity.

The mobile host embeds the NativeScript renderer. Its cache fingerprint includes
that renderer's source, so a renderer edit rebuilds the installed host even when
the package version is unchanged. Case-only edits reload independently. A run
against an older host cannot qualify a renderer correction.

The separate native input check sends coordinate taps through adb or simulator
HID, then asserts that Button, Pressable and ClickableCard each activate once.
It uses numeric hit frames and creates no images. The platform-content fixture
measures context-menu trigger and sheet callback content, and checks
sheet presentation changes and ref cleanup. Both need the same existing-device
reservation as the geometry suite.

iOS HID checks also need an IDB companion serving the selected simulator. Start
an owned companion inside the reservation and wait for its readiness message.
Use an unused port; this example uses 10882:

```sh
idb_companion --udid DEVICE_UDID --grpc-port 10882 --terminate-offline true
```

Keep that process running while the test process selects it with
`IDB_COMPANION`. Stop your companion before ending the reservation. A cached
connection record without its companion socket cannot deliver HID input.
The iOS input and preview runners use the selected simulator. Run the checks
inside the same reservation:

```sh
bun run turbo run test:layout-input --filter=@octane-xplat/platform-qualification -- android --device DEVICE_SERIAL
IDB_COMPANION=127.0.0.1:10882 bun run turbo run test:layout-input --filter=@octane-xplat/platform-qualification -- ios --device DEVICE_UDID
bun run turbo run test:layout-native --filter=@octane-xplat/platform-qualification -- android --device DEVICE_SERIAL
IDB_COMPANION=127.0.0.1:10882 bun run turbo run test:layout-native --filter=@octane-xplat/platform-qualification -- ios --device DEVICE_UDID
```

The iOS content runner opens and dismisses the context menu through simulator
HID, then measures sheet content. It waits for the preview to attach to a native
window; a detached portal is not preview-layout evidence. These checks do not
establish painted pixel parity.

Registered shader content has its own fixture and command. It is independent
of the native layout/presentation gate; the iOS shader regression remains
tracked in [issue #274](https://github.com/octane-xplat/octane-xplat/issues/274).
The command uses a registered effect and fails if its content cannot attach.
Do not replace it with an unregistered effect's unmodified-content fallback.

```sh
bun run turbo run test:shader-content --filter=@octane-xplat/platform-qualification -- android --device DEVICE_SERIAL
bun run turbo run test:shader-content --filter=@octane-xplat/platform-qualification -- ios --device DEVICE_UDID
```

This check requires the same existing-device/build reservation and creates no
images. It measures shader child layout and cleanup, not shader output fidelity.
The shader runner needs no IDB companion because it does not open a preview.

## Package-specific runners

Use the [package verification index](package-verification.md) for focused package
checks and retained probes. Consumer docs describe app-owned checks; framework
runner commands and resource prerequisites stay in this internal index.

## Experimental desktop layout qualification

Native GTK and Windows use the shared layout assertions through the private
[desktop layout harness](../../tools/platform-qualification/layout-defaults/README.md).
Build the target bundle through its owning Turbo task, then run it on the
reserved existing host. The Linux probe target uses WebKitGTK and cannot
substitute for GJS/native GTK evidence. Four independent fixture results
preserve failures while allowing later layout groups to run. Keep native
artifacts and source identity explicit; source-checkout checks with reused
native SDKs do not establish a fresh installed consumer or painted-pixel parity.

## Web–macOS layout comparison

The shared sticky footer case checks block-end placement, natural flow, section
containment, resize, style removal, and retained control identity. It uses
programmatic scrolling and JSON geometry. Reserve a native build slot before
running it in background mode.

```sh
OCTANE_MACOS_BACKGROUND=1 bun run turbo run test:layout:sticky-footer --filter=@octane-xplat/ui
```

Run the shared stacked-container fixture through both real hosts and compare its versioned measurements. This local check requires Chromium and the macOS host toolchain. It produces JSON only.

```sh
bun run turbo run test:layout:parity --filter=@octane-xplat/ui
```

The fixture uses the app-facing measurement API from [the platform guide](../../docs/packages/package-platform.md#measure-and-compare-web-and-macos-layouts). The probe's `--content-size WIDTHxHEIGHT` controls the web viewport and the macOS window content area.
