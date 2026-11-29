/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { BannerProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { Icon } from '../media/Icon.tsrx'

/** Banner — inline notice strip with optional dismiss affordance. */
const statusIcon: Record<string, string> = {
  info: 'xplat-info',
  success: 'xplat-check-circle',
  warning: 'xplat-warning',
  error: 'xplat-error',
}

/** Page-level announcement bar with status tone and actions. */
export function Banner(props: BannerProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    ref={cornerSurface.withRef((v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)))}
    id={props.id}
    className={[cornerSurface.className, 'vx-banner', props.className]}
    style={mergeStyle({ display: 'flex' }, props.style)}
  >
    {typeof props.icon === 'string' ? (
      <Icon name={props.icon} className="vx-banner-icon" />
    ) : (
      (props.icon ?? null)
    )}
    <masonview className="vx-banner-body">
      {props.children}
    </masonview>
    @if (props.onDismiss) {
      <label className="vx-banner-dismiss" text="✕" onTap={props.onDismiss} />
    }
  </masonview>
}
