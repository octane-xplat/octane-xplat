import type { SurfaceObserver } from './surface-observer'

export function observeSurface(canvas: unknown, observer: SurfaceObserver): () => void {
  if (
    !canvas ||
    typeof canvas !== 'object' ||
    !('on' in canvas) ||
    typeof canvas.on !== 'function' ||
    !('off' in canvas) ||
    typeof canvas.off !== 'function'
  ) {
    return () => {}
  }

  const { on, off } = canvas
  const loaded = () => observer.visibility(true)
  const unloaded = () => observer.visibility(false)

  on.call(canvas, 'loaded', loaded)
  on.call(canvas, 'unloaded', unloaded)
  observer.visibility(!('isLoaded' in canvas) || canvas.isLoaded !== false)
  return () => {
    off.call(canvas, 'loaded', loaded)
    off.call(canvas, 'unloaded', unloaded)
  }
}

export function bufferSize(logicalSize: number): number {
  return Math.max(1, Math.ceil(logicalSize))
}
