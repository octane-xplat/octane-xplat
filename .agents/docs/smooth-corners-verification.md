# Qualify smooth-corner behavior

> Check smooth-corner geometry, clipping, layout, packing, and native behavior before widening platform support.

Run these checks before widening SmoothCorners support or changing its geometry, clipping, layout, or resource ownership. Use the [package guide](../../docs/packages/package-smooth-corners.md) for app code and supported inputs.

## Check geometry, types, and packing

The host suite checks finite geometry, density scaling, portable colors, invalid inputs, overflow ownership, inside borders, native outline initialization, and explicit unsupported renderer failures. Type checks include public misuse cases; the dependent check may also reveal failures outside this package.

```sh
bun run turbo run test pack:check --filter=@octane-xplat/ui
bun run turbo run typecheck --filter=...@octane-xplat/ui
```

## Check real browsers

The browser suite checks computed styles, percentage and class sizing, transforms, opacity, child hit-testing, authored overflow removal, resize, and shadow separation. The opt-in focus fixture uses keyboard navigation and activation on a direct Button. It inspects the shared SVG path, live color, width and signed offset, mask bounds, cleanup after blur or child removal, and scroll-time geometry reads. The packed suite runs the same behavior from a tarball in an isolated consumer with pinned dependencies. Both are local checks outside lightweight PR CI; they do not capture images.

```sh
bun run turbo run test:smooth-corners:web test:smooth-corners:packed:web --filter=@octane-xplat/ui
XPLAT_WEB_BROWSER=firefox bun run turbo run test:smooth-corners:web --filter=@octane-xplat/ui
XPLAT_WEB_BROWSER=webkit bun run turbo run test:smooth-corners:web --filter=@octane-xplat/ui
```

Use the existing installed browser engines. A missing engine is unavailable evidence, not a pass.

## Check native runtimes

Reserve the selected physical device or simulator and native build capacity with the host resource broker before invoking native tasks. Pass an existing device ID explicitly; the package tasks never create or select devices. The Android task checks Mason border ownership, the outer elevation outline, resize, overflow and synthetic native touch dispatch. The iOS task checks the outer shadow path bounds after spread, the authored blur radius and overflow mask transitions. The AppKit task checks the hosted component’s overflow transitions, shadow placement, and the native path bounds for a pill and a spread shadow. iOS runtime behavior, disposal, background changes and broader layout remain separate qualifications. Native dispatch is separate from OS input.

The mobile probes import the UI renderer leaf to isolate Mason. Importing the full UI barrel in the isolated iOS probe loads the text engine and can fail during startup on Pretext’s Unicode property regexp. The packed consumer suite covers declaration resolution through the public mobile entry.

The AppKit probe also mounts a pill-shaped `View`. It compares the fill, border, mask, and shadow paths. It checks the solid CSS outline’s width and gap outside hidden overflow, then verifies that removing `corners` restores CSS paint.

```sh
bun run turbo run test:smooth-corners:android --filter=@octane-xplat/ui -- --device DEVICE_SERIAL
bun run turbo run test:smooth-corners:ios --filter=@octane-xplat/ui -- --device SIMULATOR_UDID
bun run turbo run test:smooth-corners:macos --filter=@octane-xplat/ui
```

The Android OS-input task sends real `adb shell input tap` events to the owned probe app. It checks corner access before clipping, corner exclusion while hidden, center access while hidden, and restored corner access after removing clipping. It requires an unlocked device with the probe app focused; it does not unlock the device or tap another app.

```sh
bun run turbo run test:smooth-corners:android-input --filter=@octane-xplat/ui -- --device DEVICE_SERIAL
```

Record the exact revision, target, device/API/density, artifact, assertions, and limitations in Silo. Geometry, native mask reads, OS input, accessibility, pixel parity, and dense-panel performance are separate evidence. Current fixtures do not qualify all of those areas. Native Windows remains unsupported.

On Linux with GTK 4.14, GJS, and Xvfb, verify the packaged GTK facade's path
conversion. This checks the engine and typelib before a widget uses the path.

```sh
bun run turbo run test:mason-corners:gtk --filter=@octane-xplat/linux-gtk
```

The [GTK widget fixture](../../packages/linux-gtk-renderer/test/fixtures/src/ui-smooth-corners-main.ts) inspects GSK render nodes for a shaped gradient, a uniform border, blurred shadows, child clipping, and a pill's authored focus outline. It checks curved `overflow: hidden` and padding-box `overflow: clip`, including stylesheet rules and shadows outside both clips. It verifies a scrollable Stack’s native adjustments, range, and retained offset through corner and overflow changes. With the X11 driver enabled, a real wheel event scrolls the shaped hidden viewport. Focus and pick assertions use GTK APIs.

GTK 4.18.6 picks descendants before calling the parent widget's `contains` vfunc. A runtime probe saw a child remain pickable in a corner excluded by the Mason path. The built-in ancestor pick clip uses GTK's rounded padding box. The Xplat shape uses GSK snapshot clipping, so a child can still receive pointer input in a visually clipped corner. The rendered shadow and outline stay outside the child clip. [GTK picking implementation](https://github.com/GNOME/gtk/blob/4.18.6/gtk/gtkwidget.c#L9697-L9772)

The packaged NativeScript Linux runner uses the matching beta.15 facade, regenerated XplatMason metadata, and a common GI schema on ARM64 and x64. The projection passes corner settings as doubles and owns the transfer-full GSK path records. The fixture reads `Gsk.RenderNode` through raw C calls on the pinned NativeScript runtime `158da846` because its projected `Gtk.Snapshot.to_node` rejects this fundamental type. GJS uses the typelib and the regular snapshot API.

## Mason core beta.11 Android binding

Mason core 1.0.0-beta.11's `setSmoothCorners` helper reads `native.style`. On the NativeScript Android probe host, the Mason view exposes `getStyle()` while `style` is undefined; the published helper throws before applying a setting. Mason core beta.12 resolves `getStyle()` as a fallback, so Xplat no longer patches that helper. The upstream release reports a packed NativeScript Android consumer test for updates and reset. This observation does not establish the behavior of other runtimes or iOS.
