import { canvasEngine, type NativeContext } from './appkit-engine.macos'
import { getGPU } from './gpu.macos'
import type { CanvasContextKind } from './props'

export interface CanvasHostView {
  bounds: { size: { width: number; height: number } }
  window: unknown
  layer: object
  removeFromSuperview(): void
}

declare function XplatCanvasAddBitmapView(parent: CanvasHostView): CanvasHostView
declare function XplatCanvasAddOpenGLView(parent: CanvasHostView, alpha: boolean): CanvasHostView | null
declare function XplatCanvasAddMetalView(parent: CanvasHostView): CanvasHostView | null
declare function XplatCanvasSetDrawableSize(
  view: CanvasHostView,
  width: number,
  height: number,
): void
declare function XplatCanvasPresentBitmap(
  view: CanvasHostView,
  rgba: object,
  width: number,
  height: number,
): void
declare function XplatCanvasNativeAddress(object: object): number
declare const NSData: { dataWithBytesLength(bytes: ArrayBuffer, length: number): object }

function watchDrawing(
  context: NativeContext,
  canvas: AppKitCanvas,
  afterCall: (method: PropertyKey) => void,
  retired: () => boolean,
) {
  const methods = new Map<PropertyKey, unknown>()
  return new Proxy(context, {
    get(target, key) {
      if (key === 'canvas') {
        return canvas
      }
      const value: unknown = Reflect.get(target, key, target)
      if (typeof value !== 'function') {
        return value
      }
      if (!methods.has(key)) {
        methods.set(key, (...args: unknown[]) => {
          if (retired()) {
            throw new Error('The Canvas context was detached')
          }
          const configuration = args[0]
          if (key === 'configure' && configuration && typeof configuration === 'object') {
            args[0] = { size: [canvas.width, canvas.height], ...configuration }
          }
          const result = Reflect.apply(value, target, args)
          afterCall(key)
          return result
        })
      }
      return methods.get(key)
    },
    set(target, key, value) {
      return Reflect.set(target, key, value, target)
    },
  })
}

interface AppKitCanvas {
  readonly clientWidth: number
  readonly clientHeight: number
  width: number
  height: number
  getContext(kind: CanvasContextKind, options?: WebGLContextAttributes): NativeContext | null
  toDataURL(format?: string, quality?: number): string
}

export interface AppKitCanvasSurface {
  canvas: AppKitCanvas
  resize(width: number, height: number): void
  dispose(): void
}

export function createAppKitCanvasSurface(parent: CanvasHostView): AppKitCanvasSurface {
  let nativeView: CanvasHostView | null = null
  let nativeContext: NativeContext | null = null
  let context: NativeContext | null = null
  let kind: CanvasContextKind | undefined
  let hasCurrentTexture = false
  let frame: number | undefined
  let width = 0
  let height = 0
  let disposed = false

  function redraw() {
    if (frame !== undefined || disposed) {
      return
    }
    frame = requestAnimationFrame(present)
  }

  function afterCall(method: PropertyKey) {
    if (kind !== 'webgpu') {
      redraw()
      return
    }
    if (method === 'getCurrentTexture') {
      hasCurrentTexture = true
      redraw()
    }
    if (method === 'configure' || method === 'unconfigure' || method === 'presentSurface') {
      hasCurrentTexture = false
    }
  }

  function present() {
    frame = undefined
    if (!nativeView || !nativeContext || !nativeView.window || !width || !height) {
      return
    }
    if (kind === '2d' && nativeContext.getImageData) {
      // Move external ImageData bytes into a JS-owned buffer for the AppKit bridge.
      const pixels = Uint8ClampedArray.from(nativeContext.getImageData(0, 0, width, height).data)
      const data = NSData.dataWithBytesLength(pixels.buffer, pixels.byteLength)
      XplatCanvasPresentBitmap(nativeView, data, width, height)
    } else if (kind === 'webgpu') {
      if (hasCurrentTexture) {
        hasCurrentTexture = false
        nativeContext.presentSurface?.()
      }
    } else {
      nativeContext.renderImmediate?.()
    }
  }

  const canvas: AppKitCanvas = {
    get clientWidth() {
      return parent.bounds.size.width
    },
    get clientHeight() {
      return parent.bounds.size.height
    },
    get width() {
      return width
    },
    set width(value: number) {
      resize(value, height)
    },
    get height() {
      return height
    },
    set height(value: number) {
      resize(width, value)
    },
    getContext(requested: CanvasContextKind, options?: WebGLContextAttributes) {
      if (disposed || !width || !height || requested === 'bitmaprenderer') {
        return null
      }
      if (context) {
        return requested === kind ? context : null
      }

      const engine = canvasEngine()
      if (requested === '2d') {
        // The legacy Metal 2D context corrupts its autorelease pool during teardown.
        nativeView = XplatCanvasAddBitmapView(parent)
        nativeContext = engine.CanvasRenderingContext2D.withCpu(
          width,
          height,
          1,
          options?.alpha ?? true,
          0,
          96,
          0,
        )
      } else if (requested === 'webgpu') {
        nativeView = XplatCanvasAddMetalView(parent)
        if (!nativeView) {
          return null
        }
        XplatCanvasSetDrawableSize(nativeView, width, height)
        nativeContext = engine.GPUCanvasContext.withLayer(
          getGPU(),
          XplatCanvasNativeAddress(nativeView.layer),
          width,
          height,
        )
      } else if (requested === 'webgl' || requested === 'webgl2') {
        nativeView = XplatCanvasAddOpenGLView(parent, options?.alpha ?? true)
        if (!nativeView) {
          return null
        }
        const WebGL =
          requested === 'webgl' ? engine.WebGLRenderingContext : engine.WebGL2RenderingContext
        const powerPreference = ['default', 'low-power', 'high-performance'].indexOf(
          options?.powerPreference ?? 'default',
        )
        nativeContext = WebGL.withView(
          XplatCanvasNativeAddress(nativeView),
          options?.alpha ?? true,
          options?.antialias ?? true,
          options?.depth ?? true,
          options?.failIfMajorPerformanceCaveat ?? false,
          powerPreference,
          options?.premultipliedAlpha ?? true,
          options?.preserveDrawingBuffer ?? false,
          options?.stencil ?? false,
          options?.desynchronized ?? false,
          false,
        )
      } else {
        return null
      }
      kind = requested
      if (!nativeContext) {
        nativeView?.removeFromSuperview()
        nativeView = null
        return null
      }
      context = watchDrawing(nativeContext, canvas, afterCall, () => disposed)
      return context
    },
    toDataURL(format = 'image/png', quality?: number) {
      return nativeContext?.toDataURL?.(format, quality) ?? 'data:,'
    },
  }

  function resize(nextWidth: number, nextHeight: number) {
    const newWidth = Number.isFinite(nextWidth) ? Math.max(0, Math.floor(nextWidth)) : 0
    const newHeight = Number.isFinite(nextHeight) ? Math.max(0, Math.floor(nextHeight)) : 0
    if (disposed || (width === newWidth && height === newHeight)) {
      return
    }
    width = newWidth
    height = newHeight
    if (!width || !height) {
      return
    }
    if (kind === 'webgpu' && nativeView) {
      hasCurrentTexture = false
      XplatCanvasSetDrawableSize(nativeView, width, height)
      nativeContext?.resize?.(XplatCanvasNativeAddress(nativeView.layer), width, height)
    } else if (kind === '2d') {
      nativeContext?.resize?.(width, height)
    }
    redraw()
  }

  return {
    canvas,
    resize,
    dispose() {
      disposed = true
      if (frame !== undefined) {
        cancelAnimationFrame(frame)
      }
      nativeContext?.unconfigure?.()
      nativeView?.removeFromSuperview()
      nativeView = null
      nativeContext = null
      context = null
    },
  }
}
