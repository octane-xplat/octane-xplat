/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { BadgeProps } from '../../props'
/** Badge — inline label chip (Astryx). Native leaf renders the same
 *  `vx-badge--{variant}` class hooks; label text is a span child. */
export function Badge(props: BadgeProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-badge', `vx-badge--${props.variant ?? 'neutral'}`, props.className]}
    style={props.style}
  >
    {typeof (props.children ?? props.label) === 'string' || typeof props.label === 'number' ? (
      <label
        text={typeof props.children === 'string' ? props.children : String(props.label ?? '')}
      />
    ) : (
      props.children
    )}
  </masonview>
}
