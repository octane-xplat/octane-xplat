# Give a control an animated metal ring

ID: metal-fx
Targets: web, ios, android, macos, windows, linux
Related APIs: @octane-xplat/metal-fx, MetalFx, @octane-xplat/canvas, Canvas

## Starting point

A working Xplat app with a button or other control to decorate.

## Requirements

- Use the same component and palette API across Xplat targets.
- Keep the ring decorative so the wrapped control can handle input.

## Acceptance criteria

- AC1: The wrapped control retains layout, pointer and keyboard behavior, and accessibility.
- AC2: Two visible rings can use different palettes and retain a still frame when paused or when reduced motion is enabled.
- AC3: Unavailable WebGL preserves the control and a static ring.

## Documentation

- AC1: [Wrap and size a control](../../../docs/packages/package-metal-fx.md).
- AC2: [Choose a palette and pause the ring](../../../docs/packages/package-metal-fx.md).
- AC3: [MetalFx fallback](../../../docs/packages/package-metal-fx.md) and [Canvas context availability](../../../docs/packages/package-canvas.md#keep-a-fallback-when-drawing-is-unavailable).
