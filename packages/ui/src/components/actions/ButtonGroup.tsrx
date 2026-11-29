/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { ButtonGroupProps } from '../../props'
import { ButtonGroupProvider } from './button-group-context'
import { SizeProvider, useSize } from '../layout/size-context'
/**
 * Connected button row — shared surface, one tab stop, arrow-key navigation on web. Import from `@octane-xplat/ui`.
 *
 * @see ButtonGroupProps.
 */
export function ButtonGroup(props: ButtonGroupProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const orientation = props.orientation ?? 'horizontal'
  const size = useSize(props.size, 'md')
  const value = { orientation, isDisabled: !!props.isDisabled, size, position: 'only' as const }

  <ButtonGroupProvider value={value}>
    <SizeProvider value={size}>
      <masonview
        ref={cornerSurface.ref}
        id={props.id}
        className={[cornerSurface.className, 'vx-button-group', `vx-button-group--${orientation}`, props.className]}
        style={mergeStyle({ display: 'flex' }, props.style)}
        accessible={true}
        accessibilityLabel={props.label}
      >
        {props.children}
      </masonview>
    </SizeProvider>
  </ButtonGroupProvider>
}
