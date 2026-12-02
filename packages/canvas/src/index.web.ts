// Platform barrels — explicit .tsrx leaf imports (moduleSuffixes don't
// reach .tsrx; same convention as @octane-xplat/ui index.*.ts).
export { Canvas } from './Canvas.web.tsrx'
export { getGPU } from './gpu.web'
export type { CanvasProps, CanvasContextKind, CanvasReady } from './props'
export { Canvas2D } from './Canvas2D.web.tsrx'
export type { Canvas2DColor, Canvas2DMark, Canvas2DProps, Canvas2DSurface } from './props-2d'
