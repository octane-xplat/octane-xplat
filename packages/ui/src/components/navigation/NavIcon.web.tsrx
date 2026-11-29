/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { NavIconProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { Icon } from '../media/Icon.web.tsrx'
import { layoutChildProps } from '../layout/layout-child.web'
import type { JSX } from 'octane/jsx-runtime'

/** Circular icon container for navigation headers (TopNavHeading,
 *  SideNavHeading). Display-only — the `icon` prop takes an element or a
 *  registered icon name. */
export function NavIcon(props: NavIconProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  <span
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    id={props.id}
    className={[cornerSurface.className, 'vx-navicon', props.className]}
    {...layoutChildProps(props, props.style)}
    aria-hidden="true"
  >
    {typeof props.icon === 'string' ? <Icon name={props.icon} size={16} /> : props.icon}
  </span>
}
