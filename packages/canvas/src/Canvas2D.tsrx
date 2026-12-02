/** @jsxImportSource @octane-xplat/jsx */
import { Screen } from '@nativescript/core'
import { Canvas } from './Canvas.tsrx'
import { paint2D } from './paint-2d'
import type { Canvas2DProps } from './props-2d'
import { useSurface2D } from './use-surface-2d.tsrx'

export function Canvas2D(props: Canvas2DProps): unknown @{
  const { attach, latest } = useSurface2D(props)

  <Canvas
    id={props.id}
    className={props.className}
    style={props.style}
    width={props.width}
    height={props.height}
    context="2d"
    onReady={({ canvas, context }) => {
      if (!context) {
        return
      }

      attach({
        present(marks) {
          const { width, height } = latest.current
          const scale = Screen.mainScreen.scale
          const pixelWidth = Math.max(1, Math.round((canvas.clientWidth || width) * scale))
          const pixelHeight = Math.max(1, Math.round((canvas.clientHeight || height) * scale))

          if (canvas.width !== pixelWidth) {
            canvas.width = pixelWidth
          }

          if (canvas.height !== pixelHeight) {
            canvas.height = pixelHeight
          }

          paint2D(context, marks, width, height, pixelWidth / width, pixelHeight / height)
        },
      })
    }}
  />
}
