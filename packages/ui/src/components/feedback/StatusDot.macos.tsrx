/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import { useEffect, useRef } from 'octane'
import type { StatusDotProps } from '../../props'
import { getColorScheme } from '../../theme/colorScheme.macos'
import { statusDotColor } from '../../theme/scheme-colors'
import { isRenderable } from '../../internal/rendering/is-renderable'

/** StatusDot — macOS leaf. The AppKit host has no `animate` — `isPulsing` is
 *  a steady dot here (documented). Variant colors come from the scheme
 *  palette mirror since the host has no CSS layer. */
export function StatusDot(props: StatusDotProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const dot = useRef<any>(null)
  const scheme = getColorScheme()

  // The AppKit layer animates via CAAnimation — a JS opacity loop is the
  // same pulse without adding host plumbing.
  useEffect(() => {
    const view = dot.current

    if (!props.isPulsing || !view) {
      return
    }

    let cancelled = false
    const beat = (opacity: number) => {
      if (cancelled || !dot.current) {
        return
      }

      const result = view.animate?.({ opacity, duration: 750 })

      if (result?.then) {
        result.then(
          () => !cancelled && beat(opacity === 1 ? 0.4 : 1),
          () => !cancelled && beat(opacity === 1 ? 0.4 : 1),
        )
      }
    }

    beat(0.4)
    return () => {
      cancelled = true
    }
  }, [props.isPulsing])

  <masonview
    ref={cornerSurface.withRef((v: any) => {
      dot.current = v
    })}
    id={props.id}
    className={[cornerSurface.className, 'vx-statusdot', `vx-statusdot--${props.variant}`, props.className]}
    style={mergeStyle(
      { display: 'flex' },
      {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: statusDotColor(props.variant, scheme),
        justifyContent: 'center',
        alignItems: 'center',
        ...styleRecord(props.style),
      },
    )}
    accessible={true}
    accessibilityRole="image"
    accessibilityLabel={props.label}
  >
    {isRenderable(props.icon) ? props.icon : null}
  </masonview>
}
