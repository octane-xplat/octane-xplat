/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { useInteractionHost } from '../../gestures/host.web.tsrx'
import { InteractionScopeProvider } from '../../gestures/context.tsrx'
import type { StackItemProps } from '../../props'
import { styleRecord } from '../../internal/layout/style-merge'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { applyWebProps } from '../../internal/platform/platformProps.web'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import { stackItemStyle } from './stack-layout'
import type { JSX } from 'octane/jsx-runtime'

/** StackItem — per-child size (`fill` grows into remaining space) and
 *  cross-axis alignment inside a `Stack`. Carries the flex `min-*: 0`
 *  reset so `size="fill" isScrollable` is a complete scroll region. */
export function StackItem(props: StackItemProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners, Boolean(props.isScrollable))

  const bindInput = useInteractionHost({ ...props, viewport: Boolean(props.isScrollable) })
  const Tag: any = props.as ?? 'div'

  const forwardedRef = useMemo(
    () =>
      refList(
        (e: any) => {
          if (e) {
            applyEscapeProps(e, props)
            applyWebProps(e, props.web)
          }
        },
        bindInput,
        props.ref,
      ),
    [bindInput, props.ref, props.ios, props.android, props.web],
  )

  <Tag
    id={props.id}
    ref={cornerSurface.withRef(forwardedRef)}
    className={[
      cornerSurface.className,
      'vx-stackitem',
      props.isScrollable ? 'vx-stackitem--scroll' : undefined,
      props.className,
    ]}
    style={{
      minWidth: 0,
      minHeight: 0,
      ...stackItemStyle(props),
      ...styleRecord(props.style),
    }}
    role={props.accessibilityRole}
    aria-label={props.accessibilityLabel}
    aria-hidden={props.accessible === false ? true : undefined}
    aria-description={props.accessibilityHint}
    aria-valuetext={props.accessibilityValue}
    aria-disabled={props.accessibilityState?.disabled}
    aria-selected={props.accessibilityState?.selected}
    aria-checked={props.accessibilityState?.checked}
    aria-live={props.accessibilityLiveRegion === 'none' ? 'off' : props.accessibilityLiveRegion}
  >
    <InteractionScopeProvider scope={props.interactionScope}>
      {props.children}
    </InteractionScopeProvider>
  </Tag>
}
