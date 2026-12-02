/** @jsxImportSource @octane-xplat/jsx */
import { useCallback, useRef } from 'octane'
import { createAppKitCanvasSurface, type AppKitCanvasSurface, type CanvasHostView } from './appkit-surface.macos'
import { layoutStyle } from './native/layout-style'
import type { CanvasProps } from './props'

export function Canvas(props: CanvasProps): unknown @{
  const host = useRef<CanvasHostView | null>(null)
  const surface = useRef<AppKitCanvasSurface | null>(null)
  const latest = useRef(props)
  const frame = useRef<number | undefined>(undefined)
  latest.current = props

  const layout = useCallback(() => {
    const view = host.current
    if (!view?.window) return
    const { width, height } = view.bounds.size
    if (width < 1 || height < 1) return
    if (surface.current) {
      surface.current.resize(width, height)
      return
    }
    const created = createAppKitCanvasSurface(view)
    surface.current = created
    created.resize(width, height)
    const { context, onReady } = latest.current
    onReady?.({ canvas: created.canvas, context: context ? created.canvas.getContext(context) : null })
  }, [])

  const bind = useCallback((view: CanvasHostView | null) => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current)
    surface.current?.dispose()
    surface.current = null
    host.current = view
    if (view) frame.current = requestAnimationFrame(layout)
  }, [layout])

  const style = layoutStyle({ ...props, width: props.width ?? 300, height: props.height ?? 150 }, 'px')
  const decorativeStyle = typeof style === 'string'
    ? style + ';pointer-events:none'
    : { ...style, pointerEvents: 'none' as const }

  <masonview
    id={props.id}
    className={props.className}
    accessible={props.decorative ? false : undefined}
    {...(props.decorative && { isUserInteractionEnabled: false })}
    style={props.decorative ? decorativeStyle : style}
    ref={bind}
    onLayoutChanged={layout}
  />
}
