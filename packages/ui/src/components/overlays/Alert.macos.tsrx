/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { AlertProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { Icon } from '../media/Icon.macos.tsrx'

/** Alert — status callout. `tone` picks a class modifier. */
export function Alert(props: AlertProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const tone = props.tone ?? 'info'

  <masonview
    ref={cornerSurface.withRef((v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)))}
    id={props.id}
    className={[cornerSurface.className, 'vx-alert', 'vx-alert--' + tone, props.className]}
    style={mergeStyle({ flexDirection: 'row', display: 'flex' }, props.style)}
  >
    @if (props.icon) {
      <Icon name={props.icon} className="vx-alert-icon" />
    }
    <masonview className="vx-alert-body">
      @if (props.title != null) {
        <label className="vx-alert-title" text={props.title} />
      }
      {props.children}
    </masonview>
  </masonview>
}
