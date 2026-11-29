/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { ScreenProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { JSX } from 'octane/jsx-runtime'

export function Screen(props: ScreenProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  <div
    id={props.id}
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    className={[cornerSurface.className, 'vx-screen', props.className]}
    style={props.style}
  >
    {props.children}
  </div>
}
