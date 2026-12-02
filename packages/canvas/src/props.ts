import type { ClassValue, CSSProperties } from 'octane/jsx-runtime'

/** Canvas context kinds; availability is per platform — 'webgpu' resolves
 *  through the native engine on iOS, Android, Windows, Linux GTK, and macOS
 *  and through `navigator.gpu` on web. 'bitmaprenderer' availability varies by backend. */
export type CanvasContextKind = '2d' | 'webgl' | 'webgl2' | 'webgpu' | 'bitmaprenderer'

/** Payload passed to onReady once the canvas element exists. */
export interface CanvasReady {
  /** The browser canvas on web and the platform's canvas handle on native. */
  canvas: any
  /** The resolved context for the `context` prop, or null when that
   *  kind is unsupported/unavailable. WebGPU still needs a device —
   *  `getGPU()` normalizes adapter/device acquisition. */
  context: any
}

/** Props for the `<Canvas>` element. */
export interface CanvasProps {
  /** clsx-style class list applied to the canvas element. */
  className?: ClassValue
  /** Inline style: CSS text or a camelCase style object. */
  style?: string | CSSProperties
  /** Exclude the canvas from pointer, keyboard and accessibility interaction. */
  decorative?: boolean
  /** Element id passed through to the host element. */
  id?: string
  /** Context kind resolved before `onReady` fires. Omit to defer
   *  `getContext` to user code (only one kind per canvas — call once). */
  context?: CanvasContextKind
  /** Web: after mount. iOS, Android, and Windows: the plugin's `ready` event.
   *  Linux GTK: after the native widget loads. AppKit: after the native view
   *  is attached and laid out. Check the context before drawing. */
  onReady?: (ready: CanvasReady) => void
  /** Numeric values map to the element's width/height — on web that is
   *  the canvas *drawing buffer* size (pair with style for display
   *  size). On Windows and Linux GTK, a number sets the layout width and the
   *  drawing-buffer width. Style can override the layout width. */
  width?: string | number
  /** Same contract as `width`: numbers set the drawing-buffer height on web
   *  and layout height plus drawing-buffer height on Windows and Linux GTK. */
  height?: string | number
}
