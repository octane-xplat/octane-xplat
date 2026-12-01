# Shape a panel without changing child overflow

ID: smooth-corners
Targets: web, ios, android, macos, linux
Related APIs: @octane-xplat/ui, SmoothCorners, CornerOptions, SmoothBorderConfig, SmoothShadowConfig, SmoothAndroidConfig

## Starting point

For clipping a primitive in place, see [primitive corners](../../../docs/app/primitives.md#shape-the-corners-of-a-ui-primitive).

A configured Xplat app uses a supported web, mobile Mason, AppKit, or GTK Mason host. Native Windows has no supported adapter. The developer needs a shared curve with independently controlled descendant clipping. Pixel parity, OS input and accessibility require their own qualification; native mask reads are not substitutes.

## Requirements

- Generate continuous, squircle, superellipse, clothoid and circular corners in logical units, including per-corner configurations.
- Preserve background painting and inside borders through updates and resizing.
- Keep child overflow visible by default and respect authored hidden overflow without clipping the component's own shadow.
- Distinguish custom shadows from Android elevation and reject invalid inputs or unsupported native renderers clearly.
- Preserve parent placement and owned-resource cleanup. Arrange children with an inner shared layout.
- On web, let a single direct control have a smooth keyboard focus ring outside the clip.

## Acceptance criteria

- AC1: Valid corner configurations generate finite, closed geometry at small and ordinary sizes; invalid radii, smoothing, exponents and dimensions fail consistently. Device density scales the complete native geometry once.
- AC2: Background updates and resize retain the exact shaped surface and inside border. Removing the border or unmounting restores component-owned decorative resources without clearing another owner's replacements.
- AC3: Visible overflow permits descendants outside the shape; hidden overflow clips them to the same curve. Removing an authored inline or class rule restores visible overflow. Record native dispatch, OS input and pixels as separate evidence.
- AC4: Web/iOS/AppKit/GTK custom shadows accept the documented inputs; web honors spread. Android custom shadow requests fail clearly and explicit elevation follows its native outline. Unsupported native Windows rendering fails clearly.
- AC5: Typed dynamic styles, parent placement and inner shared layouts follow the public contract. Packed declarations reject removed flex-container props and string styles. Runtime lifecycle and performance qualification remain distinct from compilation.

- AC6: Web keyboard focus belongs to the real control. The opt-in ring follows the panel shape outside the clip, honors the outline color, width, and offset, and stays out of hit-testing. Pointer focus keeps the ring hidden.

## Documentation

- AC1: [Valid inputs](../../../docs/packages/package-smooth-corners.md#valid-inputs-and-unsupported-hosts), [geometry checks](../../../packages/ui/tests/smooth-corners/path.test.mts), [validation cases](../../../packages/ui/tests/smooth-corners/validation.test.mts), and [native geometry adapter checks](../../../packages/ui/tests/smooth-corners/overflow.test.mts).
- AC2: [Shape a panel](../../../docs/packages/package-smooth-corners.md#shape-a-panel), [Android runtime fixture](../../../packages/ui/tests/smooth-corners/clipping.android.tsrx), [iOS runtime fixture](../../../packages/ui/tests/smooth-corners/clipping.ios.tsrx), and [host ownership regressions](../../../packages/ui/tests/smooth-corners/overflow.test.mts).
- AC3: [Clip content](../../../docs/packages/package-smooth-corners.md#clip-an-image-or-other-content), [browser hit-testing suite](../../../packages/ui/tests/smooth-corners/e2e/overflow.web.mts), [authored mobile classes](../../../apps/harness/src/tests/smooth-corners-overflow.spec.tsrx), [GTK snapshot fixture](../../../packages/linux-gtk-renderer/test/fixtures/src/ui-smooth-corners-main.ts), and the native runtime fixtures above. The GTK fixture also checks the scroll range, retained offset, and actual X11 wheel input inside a hidden curved viewport. Gap: GTK clipping applies to paint, and descendants can still receive pointer input outside the shape. Pixel parity and full OS-input/accessibility qualification are separate work.
- AC4: [Choose a shadow](../../../docs/packages/package-smooth-corners.md#choose-a-shadow), [AppKit fixture](../../../packages/ui/tests/smooth-corners/surface.macos.tsrx), [validation](../../../packages/ui/tests/smooth-corners/validation.test.mts), [GTK snapshot fixture](../../../packages/linux-gtk-renderer/test/fixtures/src/ui-smooth-corners-main.ts), and [unsupported renderer cases](../../../packages/ui/tests/smooth-corners/unsupported.test.mts). Gap: the native Windows adapter and custom Android shadows are unsupported.
- AC5: [Arrange content](../../../docs/packages/package-smooth-corners.md#arrange-content-and-set-a-border), [public type checks](../../../packages/ui/tests/smooth-corners/public-types.ts), and [layout helper cases](../../../packages/ui/tests/smooth-corners/layout-child.test.mts). Gap: dense-panel performance and the complete layout/platform matrix need qualification before broad production claims.

- AC6: [Add a smooth keyboard focus ring](../../../docs/packages/package-smooth-corners.md#add-a-smooth-keyboard-focus-ring-on-web) and [browser focus fixture](../../../packages/ui/tests/smooth-corners/e2e/overflow.web.mts). The test covers real keyboard navigation, activation, dynamic CSS tokens, and cleanup. Pixels are outside its scope.
