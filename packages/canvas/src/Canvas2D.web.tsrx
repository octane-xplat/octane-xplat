/** @jsxImportSource @octane-xplat/jsx/dom */
import { useMemo } from 'octane'
import { paint2D } from './paint-2d'
import type { Canvas2DProps } from './props-2d'
import { useSurface2D } from './use-surface-2d.tsrx'

export function Canvas2D(props: Canvas2DProps): unknown @{
  const { attach, latest } = useSurface2D(props)
  const canvasRef = useMemo(
    () => (element: HTMLCanvasElement | null) => {
      const context = element?.getContext('2d')

      attach(
        element && context
          ? {
              present(marks) {
                const { width, height } = latest.current
                const scale = window.devicePixelRatio || 1
                const pixelWidth = Math.max(1, Math.round((element.clientWidth || width) * scale))
                const pixelHeight = Math.max(
                  1,
                  Math.round((element.clientHeight || height) * scale),
                )

                if (element.width !== pixelWidth) {
                  element.width = pixelWidth
                }

                if (element.height !== pixelHeight) {
                  element.height = pixelHeight
                }

                paint2D(context, marks, width, height, pixelWidth / width, pixelHeight / height)
              },
            }
          : null,
      )
    },
    [],
  )

  <canvas
    ref={canvasRef}
    id={props.id}
    className={props.className}
    style={
      typeof props.style === 'string'
        ? `width:${props.width}px;height:${props.height}px;${props.style}`
        : { width: props.width, height: props.height, ...props.style }
    }
  />
}
