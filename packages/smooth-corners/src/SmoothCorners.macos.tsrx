/** @jsxImportSource @octane-xplat/jsx */
import './SmoothCorners.css'
import { validateSurfaceProps } from './validation.ts'
import { useCallback, useLayoutEffect, useRef } from 'octane'
import { NSNotificationCenter, NSView, NSViewFrameDidChangeNotification } from '@octane-xplat/platform/macos'
import { outerLayoutProps, paintedStyle } from './layout-child'
import { applySmoothClip, applySmoothShadow } from './apply.macos'
import type { SmoothCornersProps } from './props'
import { clipsChildren, contentLayout, contentPaintReset, surfaceLayout } from './surface'

interface OverflowStyle {
  overflow?: unknown
  overflowX?: unknown
  overflowY?: unknown
  on(event: string, apply: () => void): void
  off(event: string, apply: () => void): void
}

const overflowEvents = ['overflowChange', 'overflowXChange', 'overflowYChange'] as const
// AppKit's NativeScript style parser uses auto for an unconstrained maximum.
const unboundedSize = { maxWidth: 'auto', maxHeight: 'auto' } as const

function readOverflowStyle(view: NSView): OverflowStyle | undefined {
  // The raw AppKit ref has no CSS state. Get the Core owner from the renderer.
  const bridge = '__xplatAppKit' in globalThis ? globalThis.__xplatAppKit : undefined
  if (!bridge || typeof bridge !== 'object' || !('coreViewForHost' in bridge) ||
      typeof bridge.coreViewForHost !== 'function') {
    return undefined
  }

  const owner: unknown = bridge.coreViewForHost(view)
  if (!owner || typeof owner !== 'object' || !('style' in owner)) {
    return undefined
  }

  const style = owner.style
  if (!style || typeof style !== 'object' || !('on' in style) || typeof style.on !== 'function' ||
      !('off' in style) || typeof style.off !== 'function') {
    return undefined
  }
  return style as OverflowStyle
}

type SurfacePart = 'content' | 'surface' | 'frame'

interface SurfaceBinding {
  paint(): void
  detach(): void
}

/** The painted surface is independent of the optional content clip. */
export function SmoothCorners(props: SmoothCornersProps): unknown @{
  validateSurfaceProps(props, 'macos')

  const current = useRef(props)
  current.current = props
  const bindings = useRef<Partial<Record<SurfacePart, SurfaceBinding>>>({})

  const bind = useCallback((part: SurfacePart, host: object | null) => {
    bindings.current[part]?.detach()
    delete bindings.current[part]
    if (!(host instanceof NSView)) {
      return
    }

    const style = part === 'content' ? readOverflowStyle(host) : undefined
    const paint = () => {
      const { width, height } = host.bounds.size
      const options = current.current
      if (part === 'frame') {
        applySmoothShadow(host, width, height, options)
      } else if (part === 'surface') {
        applySmoothClip(host, width, height, options)
      } else {
        const clip = clipsChildren(style?.overflowX ?? style?.overflow, style?.overflowY ?? style?.overflow)
        applySmoothClip(host, width, height, { ...options, border: undefined }, clip)
      }
    }

    host.postsFrameChangedNotifications = true
    const center = NSNotificationCenter.defaultCenter
    const token = center.addObserverForNameObjectQueueUsingBlock(
      NSViewFrameDidChangeNotification, host, null, paint,
    )
    for (const event of overflowEvents) {
      style?.on(event, paint)
    }
    bindings.current[part] = {
      paint,
      detach() {
        center.removeObserver(token)
        for (const event of overflowEvents) {
          style?.off(event, paint)
        }
      },
    }
    paint()
  }, [])

  const bindContent = useCallback((host: object | null) => bind('content', host), [bind])
  const bindSurface = useCallback((host: object | null) => bind('surface', host), [bind])
  const bindFrame = useCallback((host: object | null) => bind('frame', host), [bind])

  useLayoutEffect(() => {
    for (const binding of Object.values(bindings.current)) {
      binding.paint()
    }
  }, null)

  return (
    <masonview
      ref={bindFrame}
      className={['vx-smooth-corners-frame', props.className]}
      style={{
        display: 'grid',
        ...contentPaintReset,
        padding: 0,
        overflow: 'visible',
        ...outerLayoutProps(props).style,
      }}
    >
      <masonview
        ref={bindContent}
        id={props.id}
        className={['vx-smooth-corners', props.className]}
        style={{
          ...paintedStyle(props.style),
          ...contentPaintReset,
          ...contentLayout,
          ...unboundedSize,
        }}
      >
        <masonview
          ref={bindSurface}
          className={props.className}
          style={{ ...paintedStyle(props.style), ...surfaceLayout, ...unboundedSize, pointerEvents: 'none' }}
        />
        {props.children}
      </masonview>
    </masonview>
  )
}
