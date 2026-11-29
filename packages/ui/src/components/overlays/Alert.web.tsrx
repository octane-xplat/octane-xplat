/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { AlertProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { Icon } from '../media/Icon.web.tsrx'
import type { JSX } from 'octane/jsx-runtime'

/** Alert — status callout. `tone` picks a class modifier; error gets
 *  role=alert, the rest role=status. */
export function Alert(props: AlertProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const tone = props.tone ?? 'info'

  <div
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    id={props.id}
    className={[cornerSurface.className, 'vx-alert', 'vx-alert--' + tone, props.className]}
    style={props.style}
    role={tone === 'error' ? 'alert' : 'status'}
  >
    @if (props.icon) {
      <Icon name={props.icon} className="vx-alert-icon" />
    }
    <div className="vx-alert-body">
      @if (props.title != null) {
        <span className="vx-alert-title">{props.title}</span>
      }
      {props.children}
    </div>
  </div>
}
