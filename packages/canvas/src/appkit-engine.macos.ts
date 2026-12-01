// The AppKit host registers the pinned engine before evaluating the app.
const engineName = '@nativescript/canvas-napi-darwin-universal'

export interface NativeContext {
  resize?(...dimensions: number[]): void
  renderImmediate?(): void
  presentSurface?(): void
  unconfigure?(): void
  getImageData?(x: number, y: number, width: number, height: number): { data: Uint8ClampedArray }
  toDataURL?(format?: string, quality?: number): string
}

interface WebGLFactory {
  withView(
    view: number,
    alpha: boolean,
    antialias: boolean,
    depth: boolean,
    failIfMajorPerformanceCaveat: boolean,
    powerPreference: number,
    premultipliedAlpha: boolean,
    preserveDrawingBuffer: boolean,
    stencil: boolean,
    desynchronized: boolean,
    xrCompatible: boolean,
  ): NativeContext
}

interface CanvasEngine {
  GPU: { getInstance(): object }
  CanvasRenderingContext2D: {
    withCpu(
      width: number,
      height: number,
      density: number,
      alpha: boolean,
      fontColor: number,
      ppi: number,
      direction: number,
    ): NativeContext
  }
  GPUCanvasContext: {
    withLayer(gpu: object, metalLayer: number, width: number, height: number): NativeContext
  }
  WebGLRenderingContext: WebGLFactory
  WebGL2RenderingContext: WebGLFactory
}

const host = globalThis as typeof globalThis & {
  __xplatNodeApiAddons?: Record<string, CanvasEngine>
}

export function canvasEngine(): CanvasEngine {
  const engine = host.__xplatNodeApiAddons?.[engineName]
  if (!engine) {
    throw new Error('Canvas requires the Node-API engine staged by the Xplat macOS build.')
  }
  return engine
}
