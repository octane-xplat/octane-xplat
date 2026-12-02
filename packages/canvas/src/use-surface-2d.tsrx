import { useEffect, useRef } from 'octane'
import type { Canvas2DProps, Canvas2DSurface } from './props-2d'

/** Bind a surface once per host attachment and retire it before notifying the caller. */
export function useSurface2D(props: Canvas2DProps): {
  latest: { current: Canvas2DProps }
  attach: (surface: Canvas2DSurface | null, cleanup?: () => void) => void
} {
  const latest = useRef(props)

  latest.current = props

  const release = useRef<(() => void) | undefined>(undefined)

  function detach() {
    const dispose = release.current

    release.current = undefined
    dispose?.()
  }

  useEffect(() => detach, [])

  return {
    latest,
    attach(surface, cleanup) {
      detach()
      if (surface) {
        let target: Canvas2DSurface | null = surface
        const onReady = latest.current.onReady

        release.current = () => {
          target = null
          try {
            cleanup?.()
          } finally {
            onReady?.(null)
          }
        }

        onReady?.({
          present(marks) {
            target?.present(marks)
          },
        })
      }
    },
  }
}
