/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { NavIconProps } from '../../props'
import { Icon } from '../media/Icon.macos.tsrx'
import { layoutChildProps } from '../layout/layout-child'

/** Circular icon container for navigation headers. Display-only. */
export function NavIcon(props: NavIconProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-navicon', props.className]}
    {...layoutChildProps(
      props,
      mergeStyle(
        { justifyContent: 'center', alignItems: 'center' },
        mergeStyle({ display: 'flex' }, props.style),
      ),
    )}
  >
    {typeof props.icon === 'string' ? <Icon name={props.icon} size={16} /> : props.icon}
  </masonview>
}
