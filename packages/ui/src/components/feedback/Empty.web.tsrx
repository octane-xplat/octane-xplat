/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { EmptyProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { Icon } from '../media/Icon.web.tsrx'
import type { JSX } from 'octane/jsx-runtime'

/** Empty — empty-state block: icon + title + description + actions
 *  (Astryx `EmptyState`). `isCompact` tightens the rhythm via the
 *  `vx-empty--compact` class hook. */
export function Empty(props: EmptyProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  <div
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    id={props.id}
    className={[cornerSurface.className, 'vx-empty', props.isCompact && 'vx-empty--compact', props.className]}
    style={props.style}
  >
    {props.icon ? (
      typeof props.icon === 'string' ? (
        <Icon name={props.icon} className="vx-empty-icon" />
      ) : (
        props.icon
      )
    ) : null}
    @if (props.title != null) {
      <span className="vx-empty-title">{props.title}</span>
    }
    @if (props.description != null) {
      <span className="vx-empty-desc">{props.description}</span>
    }
    {props.children}
    @if (props.actions != null) {
      <div className="vx-empty-actions">{props.actions}</div>
    }
  </div>
}
