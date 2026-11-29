/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { PressableProps } from '../../props'
import { useInteractionHost } from '../../gestures/host.macos.tsrx'
import { pressOptions } from '../../gestures/semantic-press'
import { InteractionScopeProvider } from '../../gestures/context.tsrx'
import { refList } from '../../internal/accessibility/ref-list'
import { layoutChildProps } from '../layout/layout-child'

const semanticAction = () => {}

export function Pressable(props: PressableProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const bindInput = useInteractionHost({
    ...props,
    gestures: props.disabled ? undefined : props.gestures,
    onPan: props.disabled ? undefined : props.onPan,
    onPinch: props.disabled ? undefined : props.onPinch,
    press: pressOptions(props),
  })

  <masonview
    ref={cornerSurface.withRef(refList(bindInput, props.ref))}
    {...layoutChildProps(props, props.style)}
    id={props.id}
    testID={props.testID}
    accessible={props.accessible}
    className={[cornerSurface.className, 'vx-pressable', props.className]}
    disabled={props.disabled}
    onTap={props.disabled ? undefined : semanticAction}
    onDoubleTap={props.disabled || !props.onDoublePress ? undefined : semanticAction}
    accessibilityLabel={props.accessibilityLabel}
    accessibilityHint={props.accessibilityHint}
    accessibilityValue={props.accessibilityValue}
    accessibilityState={{
      ...props.accessibilityState,
      disabled: props.disabled || props.accessibilityState?.disabled,
    }}
    accessibilityRole={props.accessibilityRole ?? (props.onPress ? 'button' : undefined)}
  >
    <InteractionScopeProvider scope={props.interactionScope}>
      {props.children}
    </InteractionScopeProvider>
  </masonview>
}
