/** @jsxImportSource @octane-xplat/jsx */
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { ListItemProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { useListContext } from './list-context'
import { followHref } from '../navigation/nav-href'

interface DelegateTarget {
  notify?(event?: any): void
  click?(): void
  focus?(): void
}

/** ListItem — a `List` row: marker + startContent + label/description +
 *  endContent. `onPress`/`href` interactive; `href` resolves through the
 *  deep-link table (external open has no AppKit analog here). */
export function ListItem(props: ListItemProps): unknown @{
  const ctx = useListContext()
  const interactive = props.onPress != null || props.href != null

  const activate = () => {
    if (props.isDisabled) {
      return
    }

    if (props.onPress != null) {
      props.onPress()
      return
    }

    if (props.delegateRef?.current != null) {
      const target = props.delegateRef.current as DelegateTarget

      target.notify?.({ eventName: 'tap', object: target })
      target.click?.()
      target.focus?.()
      return
    }

    if (props.href != null) {
      followHref(props.href)
    }
  }

  const labelNode =
    typeof props.label === 'string' ? (
      <label className="vx-listitem-label" text={props.label} />
    ) : (
      props.label
    )

  const descriptionNode =
    props.description == null ? null : typeof props.description === 'string' ? (
      <label className="vx-listitem-desc" text={props.description} />
    ) : (
      props.description
    )

  const forwardedRef = useMemo(
    () =>
      refList((v: any) => {
        if (v) {
          void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <masonview
    id={props.id}
    ref={forwardedRef}
    className={[
      'vx-listitem',
      ctx.row != null && 'vx-list-row',
      ctx.row?.hasDivider && 'vx-list-row--divider',
      `vx-listitem--density-${ctx.density}`,
      interactive && 'vx-listitem--interactive',
      props.isDisabled && 'vx-listitem--disabled',
      props.isSelected && 'vx-listitem--selected',
      props.className,
    ]}
    style={mergeStyle(
      { flexDirection: 'row', alignItems: 'center' },
      mergeStyle({ display: 'flex' }, props.style),
    )}
    onTap={interactive && !props.isDisabled ? activate : undefined}
    accessibilityLabel={props.accessibilityLabel}
    accessibilityRole={
      props.accessibilityRole ??
      (props.href != null ? 'link' : props.onPress != null ? 'button' : 'text')
    }
    accessibilityState={{ disabled: props.isDisabled, selected: props.isSelected }}
  >
    {ctx.row?.marker}
    {props.startContent != null ? (
      <masonview className="vx-listitem-start" style={{ display: 'flex' }}>
        {props.startContent}
      </masonview>
    ) : null}
    <masonview className="vx-listitem-body">
      {labelNode}
      {descriptionNode}
      {props.children}
    </masonview>
    {props.endContent != null ? (
      <masonview className="vx-listitem-end" style={{ display: 'flex' }}>
        {props.endContent}
      </masonview>
    ) : null}
  </masonview>
}
