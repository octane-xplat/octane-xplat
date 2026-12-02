# `@octane-xplat/canvas`

> Canvas/GPU surface for Octane xplat — web <canvas> + @nativescript/canvas (2D, WebGL/WebGL2, WebGPU/WGSL)

Use one drawing component for 2D, WebGL, WebGL2, and WebGPU on web, iOS,
Android, Windows, Linux GTK, and macOS AppKit.

```sh
bun add @octane-xplat/canvas
```

For a browser shader, follow [Draw a GPU gradient with vgpu](../app/vgpu.md).
It uses this package directly and covers failure handling, cleanup, and the
current phone and desktop boundaries.

```tsx
import { Canvas } from '@octane-xplat/canvas'

export function Drawing() {
  return (
    <Canvas
      context="2d"
      width={640}
      height={480}
      onReady={({ context }) => {
        if (!context) return
        context.fillStyle = '#2563eb'
        context.fillRect(0, 0, 80, 80)
      }}
    />
  )
}
```

Pass `context` to have the leaf resolve it before `onReady`, or omit it and
call `getContext` yourself — one kind per canvas, decided on first call.
`onReady` fires after mount on web, on the plugin's `ready` event on
iOS, Android, and Windows. Linux GTK calls it after its widget loads, and
macOS calls it after the view attaches and has a size. For WebGPU,
`getGPU()` normalizes adapter/device acquisition across targets.

```tsx
import { Canvas, getGPU } from '@octane-xplat/canvas'

export function DeferredCanvas() {
  return (
    <Canvas
      onReady={({ canvas }) => {
        const context = canvas.getContext('2d')
        if (context) context.fillRect(0, 0, 20, 20)
      }}
    />
  )
}
const gpu = getGPU()
const adapter = await gpu?.requestAdapter()
const device = await adapter?.requestDevice()
```

On Windows and Linux GTK, start with positive `width` and `height` values.
They size the drawing buffer and set the view's layout size.
Use `style.width` and `style.height` to override the layout size.

```tsx
import { Canvas } from '@octane-xplat/canvas'

export function LargeDrawing() {
  return <Canvas width={640} height={480} style={{ width: 320, height: 240 }} />
}
```

In an existing Windows app, apply the framework patches after installing Canvas.
The Canvas patch lets NativeScript recreate the WinUI drawing surface during hot
reload.

```sh
bun run xplat patches apply
```

For Linux, [configure a GTK app](../platform/linux-gtk.md) and package it with
`xplat build linux`. The archive includes the Canvas and FontManager libraries.
Drawing uses the system EGL/GLES driver for 2D and WebGL and Vulkan for WebGPU.

```sh
bun run xplat build linux
```

[Generated API reference](https://octane-xplat.goddardai.org/api-canvas).

For macOS, [configure an AppKit app](../platform/macos-native.md) and build it
with Xcode. The Canvas package adds a native view and includes its rendering
engine in the app. AppKit uses CPU-backed 2D, OpenGL for WebGL and WebGL2,
and Metal for WebGPU.

```sh
bun run xplat build macos
```

## Draw a frame of circles and lines

Use `Canvas2D` when you can describe the whole drawing as a list of circles
and lines. This draws a translucent blue line behind a red dot. Each call to
`present` replaces the drawing, so `present([])` clears it.

```tsx
import { Canvas2D } from '@octane-xplat/canvas'

export function Connection() {
  return (
    <Canvas2D width={64} height={64} onReady={(surface) => {
      surface?.present([
        { kind: 'line', x1: 8, y1: 8, x2: 56, y2: 56, width: 2, color: [0, 0, 1, 0.5] },
        { kind: 'circle', x: 32, y: 32, radius: 8, color: [1, 0, 0, 1] },
      ])
    }} />
  )
}
```

Colors are red, green, blue, and opacity, each from 0 to 1. Coordinates use
the logical `width` and `height` you pass in CSS pixels or native layout units.
The same frame API has implementations for web, iOS, Android, Windows,
macOS, and native Linux GTK. For an animated example, see
[ThinkingOrbs](package-thinking-orbs.md).

## Keep a fallback when drawing is unavailable

`getContext()` returns `null` when the renderer cannot create the requested
context. For example, AppKit has no `bitmaprenderer` context and a device may
have no usable WebGPU adapter. Keep your static illustration until drawing
succeeds.

```tsx
import { Canvas, getGPU } from '@octane-xplat/canvas'
import { Text, View } from '@octane-xplat/ui'
import { useState } from 'octane'

export function DrawingWithFallback() {
  const [drawn, setDrawn] = useState(false)
  return (
    <View>
      {!drawn && <Text>Blue square illustration</Text>}
      <Canvas
        context="2d"
        width={80}
        height={80}
        onReady={({ canvas, context }) => {
          const drawing = context ?? canvas.getContext('2d')
          if (!drawing) return
          drawing.fillStyle = '#2563eb'
          drawing.fillRect(0, 0, 80, 80)
          setDrawn(true)
        }}
      />
    </View>
  )
}

const gpu = getGPU()
const adapter = await gpu?.requestAdapter()
```

Per-target limits are recorded in
[known limits](https://octane-xplat.goddardai.org/known-limits). Exercised by
[`CanvasDemo`](https://github.com/octane-xplat/octane-xplat/blob/main/packages/demos/src/CanvasDemo.tsrx) (including a WGSL path).

## Use a canvas as a decoration

Pass `decorative` when the canvas only paints chrome. This lets pointer input reach the control beneath the canvas and excludes the canvas from accessibility navigation.

```tsx
<Canvas decorative context="2d" width={140} height={40} />
```
