/** @jsxImportSource @octane-xplat/jsx */
import { useCornerHost } from '@octane-xplat/smooth-corners/host'
import { useInteractionHost } from '../../gestures/host.macos.tsrx'
import { InteractionScopeProvider } from '../../gestures/context.tsrx'
import type { ViewProps } from '../../props'
import { refList } from '../../internal/accessibility/ref-list'
import { layoutChildProps } from './layout-child'

export function View(props: ViewProps): unknown @{
  const bindInput = useInteractionHost(props)
  const cornerRef = useCornerHost(props.corners)

  <masonview
    id={props.id}
    ref={refList(bindInput, cornerRef, props.ref)}
    {...layoutChildProps(props, props.style)}
    className={['vx-view', props.corners !== undefined && 'vx-corner-host', props.className]}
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
