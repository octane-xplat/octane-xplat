/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { BadgeProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { JSX } from 'octane/jsx-runtime'

/** Badge — inline label chip (Astryx `Badge`). `label`/`variant` paint the
 *  pill; `vx-badge--{variant}` class hooks own the palette. */
export function Badge(props: BadgeProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  <span
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    id={props.id}
    className={[cornerSurface.className, 'vx-badge', `vx-badge--${props.variant ?? 'neutral'}`, props.className]}
    style={props.style}
  >
    {props.children ?? props.label}
  </span>
}
