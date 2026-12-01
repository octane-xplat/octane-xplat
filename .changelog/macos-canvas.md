### Draw with Canvas on macOS

Use `@octane-xplat/canvas` for 2D, WebGL, WebGL2, and WebGPU in a native AppKit app. The macOS build includes the engine in the app bundle.

```tsx
<Canvas width={320} height={240} context="2d" onReady={({ context }) => {
  context?.fillRect(0, 0, 32, 32)
}} />
```

See the [Canvas guide](https://octane-xplat.goddardai.org/packages/package-canvas) for setup.
