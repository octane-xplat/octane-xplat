# Keep an illustration when Canvas drawing is unavailable

ID: canvas-fallback
Targets: web, ios, android, macos, windows, linux
Related APIs: @octane-xplat/canvas, Canvas, CanvasReady, Canvas2D, getContext, getGPU

## Starting point

A working app and a static illustration or description to show when drawing
is unavailable.

## Requirements

- Import and mount Canvas safely using the target's workspace or published package entry.
- Discover unavailable contexts before attempting to draw or acquire a device.
- Preserve the caller's static fallback when drawing is unsupported.

## Acceptance criteria

- AC1: The shared package import and props typecheck on each target; macOS selects its AppKit engine.
- AC2: The caller can inspect the resolved context or defer acquisition through `canvas.getContext()` and handle null before drawing. AppKit returns null for `bitmaprenderer`.
- AC3: The caller can check `getGPU()` and the requested adapter before acquiring a device.
- AC4: An unavailable context leaves the caller-owned static fallback present.

## Documentation

- AC1: [Canvas setup and basic drawing](../../../docs/packages/package-canvas.md) and [platform module resolution](../../../docs/platform/module-resolution.md#file-variants).
- AC2: [Nullable acquisition and fallback](../../../docs/packages/package-canvas.md#keep-a-fallback-when-drawing-is-unavailable).
- AC3: [GPU availability](../../../docs/packages/package-canvas.md#keep-a-fallback-when-drawing-is-unavailable).
- AC4: [Caller-owned fallback](../../../docs/packages/package-canvas.md#keep-a-fallback-when-drawing-is-unavailable) and [AppKit runtime fixture](../../../packages/canvas/tests/drawing.macos.tsrx).
