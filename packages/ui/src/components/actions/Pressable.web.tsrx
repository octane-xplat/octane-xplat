/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { useMemo } from 'octane'
import { styleRecord } from '../../internal/layout/style-merge'
import { refList } from '../../internal/accessibility/ref-list'
import type { PressableProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { layoutChildProps } from '../layout/layout-child.web'
import { useInteractionHost } from '../../gestures/host.web.tsrx'
import { pressOptions } from '../../gestures/press-options'
import { InteractionScopeProvider } from '../../gestures/context.tsrx'
import type { JSX } from 'octane/jsx-runtime'

/** Internal contract shared with Button — `_nativeButton` renders a real
 *  `<button type="button">` instead of `div[role=button]` so the control gets
 *  native focus/activation/disabled semantics. Not part of the public props;
 *  Button is the only producer. */
export interface PressableInternalProps extends PressableProps {
  _nativeButton?: boolean
  _nativeAnchor?: boolean
  href?: string
  target?: string
  _describedBy?: string
  _buttonType?: 'button' | 'submit' | 'reset'
  _buttonName?: string
  _buttonValue?: string | number
  _buttonForm?: string
  _anchorRel?: string
}

export function Pressable(props: PressableProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const internal = props as PressableInternalProps
  const asButton = internal._nativeButton === true
  const asAnchor = internal._nativeAnchor === true
  const Tag: 'button' | 'a' | 'div' = asButton ? 'button' : asAnchor ? 'a' : 'div'
  const bindInput = useInteractionHost({
    ...props,
    gestures: props.disabled ? undefined : props.gestures,
    onPan: props.disabled ? undefined : props.onPan,
    onPinch: props.disabled ? undefined : props.onPinch,
    press: pressOptions(props),
  })

  const forwardedRef = useMemo(
    () =>
      refList(
        (e: any) => {
          if (e) {
            applyEscapeProps(e, props)
          }
        },
        bindInput,
        props.ref,
      ),
    [bindInput, props.ref, props.ios, props.android, props.web],
  )

  <Tag
    ref={cornerSurface.withRef(forwardedRef)}
    type={asButton ? (internal._buttonType ?? 'button') : undefined}
    name={asButton ? internal._buttonName : undefined}
    value={asButton ? internal._buttonValue : undefined}
    form={asButton ? internal._buttonForm : undefined}
    href={asAnchor ? internal.href : undefined}
    target={asAnchor ? internal.target : undefined}
    rel={
      asAnchor
        ? (internal._anchorRel ?? (internal.target === '_blank' ? 'noreferrer' : undefined))
        : undefined
    }
    disabled={asButton && props.disabled ? true : undefined}
    id={props.id}
    data-testid={props.testID}
    className={[cornerSurface.className, 'vx-pressable', props.className]}
    {...layoutChildProps(props, {
      ...styleRecord(props.style),
      ...(props.hitSlop ? { margin: -props.hitSlop, padding: props.hitSlop } : {}),
    })}
    role={asButton || asAnchor ? undefined : (props.accessibilityRole ?? 'button')}
    aria-label={props.accessibilityLabel}
    aria-describedby={internal._describedBy}
    aria-description={props.accessibilityHint}
    aria-valuetext={props.accessibilityValue}
    aria-busy={props.accessibilityState?.busy || undefined}
    aria-disabled={props.accessibilityState?.disabled || (!asButton && props.disabled) || undefined}
    aria-selected={props.accessibilityState?.selected}
    aria-checked={props.accessibilityState?.checked}
    aria-pressed={props.accessibilityState?.pressed}
    aria-expanded={props.accessibilityState?.expanded}
    aria-live={props.accessibilityLiveRegion === 'none' ? 'off' : props.accessibilityLiveRegion}
    aria-hidden={props.accessible === false ? true : undefined}
    tabIndex={
      asAnchor
        ? props.disabled
          ? -1
          : undefined
        : asButton
          ? undefined
          : props.onPress && !props.disabled && props.accessible !== false
            ? 0
            : -1
    }
  >
    <InteractionScopeProvider scope={props.interactionScope}>
      {props.children}
    </InteractionScopeProvider>
  </Tag>
}
