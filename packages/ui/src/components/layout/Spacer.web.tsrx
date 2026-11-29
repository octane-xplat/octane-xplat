/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { SpacerProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { JSX } from 'octane/jsx-runtime'

export function Spacer(props: SpacerProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  <div
    id={props.id}
    className={[cornerSurface.className, 'vx-spacer', props.className]}
    style={props.style}
    ref={cornerSurface.withRef((el: any) => applyEscapeProps(el, props))}
  />
}
