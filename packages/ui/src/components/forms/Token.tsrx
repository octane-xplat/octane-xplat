/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import { Utils } from '@nativescript/core'
import type { TokenProps } from '../../props'
import { cx } from '@octane-xplat/lib'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { nativeAccessibilityState } from '../../internal/accessibility/native-accessibility'
import { Icon } from '../media/Icon.tsrx'
import { Pressable } from '../actions/Pressable.tsrx'

/** Token — inline entity chip. Native leaf: a chip row; `onClick`/`href`
 *  (opens the URL) make it pressable, `onRemove` adds the ✕ affordance. */
export function Token(props: TokenProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)
  const icon =
    props.icon == null ? null : typeof props.icon === 'string' ? (
      <Icon name={props.icon} size={14} />
    ) : (
      props.icon
    )

  const activate = () => {
    if (props.isDisabled) {
      return
    }

    if (props.href != null) {
      Utils.openUrl(props.href)
    } else {
      props.onClick?.()
    }
  }

  const interactive = !props.isDisabled && (props.onClick != null || props.href != null)

  const content = (
    <>
      {icon}
      @if (!props.isLabelHidden) {
        <label className="vx-token-label" text={props.label} />
      }
      {props.endContent}
      @if (props.onRemove != null) {
        <Pressable
        corners={props.corners}
          className="vx-token-remove"
          disabled={props.isDisabled}
          onPress={() => props.onRemove?.()}
          accessibilityLabel={'Remove ' + props.label}
        >
          <label text="✕" />
        </Pressable>
      }
    </>
  )

  const classes = cx(
    'vx-token',
    `vx-token--size-${props.size ?? 'md'}`,
    `vx-token--${props.color ?? 'default'}`,
    interactive && 'vx-token--interactive',
    props.isDisabled && 'vx-token--disabled',
    props.className,
  )

  const a11yState = nativeAccessibilityState({ disabled: props.isDisabled })

  if (interactive) {
    return (
      <Pressable
        id={props.id}
        className={classes}
        style={props.style}
        disabled={props.isDisabled}
        onPress={activate}
        accessibilityLabel={props.label}
        accessibilityHint={props.description}
        accessibilityRole={props.href != null ? 'link' : 'button'}
        ios={props.ios}
        android={props.android}
        ref={props.ref}
      >
        {content}
      </Pressable>
    )
  }

  const forwardedRef = useMemo(
    () =>
      refList((v: any) => {
        if (v) {
          void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  return (
    <masonview
      ref={cornerSurface.withRef(forwardedRef)}
      id={props.id}
      className={[cornerSurface.className, classes]}
      style={mergeStyle({ display: 'flex' }, props.style)}
      accessibilityLabel={props.isLabelHidden ? props.label : undefined}
      accessibilityHint={props.description}
      accessibilityState={a11yState}
    >
      {content}
    </masonview>
  )
}
