/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { EmptyProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { Icon } from '../media/Icon.tsrx'

/** Empty — empty-state block: icon + title + description + actions. */
export function Empty(props: EmptyProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    ref={cornerSurface.withRef((v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)))}
    id={props.id}
    className={[cornerSurface.className, 'vx-empty', props.isCompact && 'vx-empty--compact', props.className]}
    style={mergeStyle({ display: 'flex' }, props.style)}
  >
    {props.icon ? (
      typeof props.icon === 'string' ? (
        <Icon name={props.icon} className="vx-empty-icon" />
      ) : (
        props.icon
      )
    ) : null}
    @if (props.title != null) {
      <label
        className="vx-empty-title"
        text={typeof props.title === 'string' ? props.title : ''}
      />
    }
    @if (props.description != null) {
      <label
        className="vx-empty-desc"
        text={typeof props.description === 'string' ? props.description : ''}
      />
    }
    {typeof props.title === 'string' ? null : props.title}
    {typeof props.description === 'string' ? null : props.description}
    {props.children}
    @if (props.actions != null) {
      <masonview className="vx-empty-actions">{props.actions}</masonview>
    }
  </masonview>
}
