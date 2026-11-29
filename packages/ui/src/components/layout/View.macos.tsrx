/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { useInteractionHost } from '../../gestures/host.macos.tsrx'
import { InteractionScopeProvider } from '../../gestures/context.tsrx'
import type { ViewProps } from '../../props'
import { refList } from '../../internal/accessibility/ref-list'
import { layoutChildProps } from './layout-child'

export function View(props: ViewProps): unknown @{
  const bindInput = useInteractionHost(props)
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    id={props.id}
    ref={cornerSurface.withRef(refList(bindInput, props.ref))}
    {...layoutChildProps(props, props.style)}
    className={['vx-view', cornerSurface.className, props.className]}
    accessible={props.accessible}
    accessibilityLabel={props.accessibilityLabel}
    accessibilityRole={props.accessibilityRole}
    accessibilityHint={props.accessibilityHint}
    accessibilityValue={props.accessibilityValue}
    accessibilityState={props.accessibilityState}
  >
    <InteractionScopeProvider scope={props.interactionScope}>
      {props.children}
    </InteractionScopeProvider>
  </masonview>
}

export const Column: typeof View = View
