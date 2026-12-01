### Draw with Canvas on Linux GTK

Use `@octane-xplat/canvas` for 2D, WebGL, WebGL2, and WebGPU in a native GTK app. The Linux build includes the drawing libraries in the app archive.

```tsx
<Canvas width={320} height={240} context="2d" onReady={({ context }) => {
  context?.fillRect(0, 0, 32, 32)
}} />
```

See the [Canvas guide](https://octane-xplat.goddardai.org/packages/package-canvas) for setup.
