/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { StatusDotProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { Tooltip } from '../overlays/Tooltip.web.tsrx'
import { isRenderable } from '../../internal/rendering/is-renderable'
import type { JSX } from 'octane/jsx-runtime'

/** StatusDot — an 8px colored status signal. Non-focusable `role="img"` with
 *  `aria-label` so the status reaches screen readers without hover. `icon`
 *  paints in the variant's on-color inside an aria-hidden span; `isPulsing`
 *  animates (reduced-motion users get the still dot). */
export function StatusDot(props: StatusDotProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const dot = (
    <span
      ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
      id={props.id}
      role="img"
      aria-label={props.label}
      className={[
        cornerSurface.className,
        'vx-statusdot',
        `vx-statusdot--${props.variant}`,
        props.isPulsing && 'vx-statusdot--pulse',
        props.className,
      ]}
      style={props.style}
    >
      @if (isRenderable(props.icon)) {
        <span className="vx-statusdot-icon" aria-hidden="true">
          {props.icon}
        </span>
      }
    </span>
  )

  return props.tooltip != null ? <Tooltip trigger={dot} content={props.tooltip} /> : dot
}
