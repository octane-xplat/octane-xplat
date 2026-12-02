import type { SurfaceObserver } from './surface-observer'

export function observeSurface(canvas: unknown, observer: SurfaceObserver): () => void {
  if (!(canvas instanceof HTMLCanvasElement)) {
    return () => {}
  }

  let intersects = true
  const update = () => observer.visibility(intersects && !document.hidden)
  const intersection =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          intersects = entry.isIntersecting
          update()
        })
      : undefined

  const lost = (event: Event) => {
    event.preventDefault()
    observer.context(false)
  }

  const restored = () => observer.context(true)

  intersection?.observe(canvas)
  document.addEventListener('visibilitychange', update)
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)
  update()
  return () => {
    intersection?.disconnect()
    document.removeEventListener('visibilitychange', update)
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
  }
}

export function bufferSize(logicalSize: number): number {
  return Math.max(1, Math.ceil(logicalSize * (window.devicePixelRatio || 1)))
}
