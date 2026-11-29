/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { AbsoluteProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { JSX } from 'octane/jsx-runtime'

export function Absolute(props: AbsoluteProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  <div
    id={props.id}
    className={[cornerSurface.className, 'vx-absolute', props.className]}
    style={props.style}
    ref={cornerSurface.withRef((el: any) => applyEscapeProps(el, props))}
    role={props.accessibilityRole}
    aria-label={props.accessibilityLabel}
    aria-hidden={props.accessible === false ? true : undefined}
    aria-description={props.accessibilityHint}
    aria-valuetext={props.accessibilityValue}
    aria-disabled={props.accessibilityState?.disabled}
    aria-selected={props.accessibilityState?.selected}
    aria-checked={props.accessibilityState?.checked}
    aria-live={props.accessibilityLiveRegion === 'none' ? 'off' : props.accessibilityLiveRegion}
  >
    {props.children}
  </div>
}
