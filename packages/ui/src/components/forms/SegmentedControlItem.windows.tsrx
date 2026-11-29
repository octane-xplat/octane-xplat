/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import 'octane/signals'
import { useCallback, useContext, useEffect, useRef } from 'octane'
import type { View } from '@nativescript/core'
import { WindowsRadioContext } from './radio-context.windows'
import { useMeasure$ } from '../layout/useMeasure.tsrx'
import './radio-control.windows'
import './RadioGroup.windows.css'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { SegmentedControlItemProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { SegmentedControlContext } from './option-list-contexts'

/** `SegmentedControlItem` — one segment inside a `SegmentedControl`
 *  (Astryx child part). Reads selected state from the group context;
 *  standalone renders a presentational segment. */
export function SegmentedControlItem(props: SegmentedControlItemProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const ctx = useContext(SegmentedControlContext)
  const selected = typeof ctx?.selected === 'string' && ctx.selected === props.value
  const disabled = Boolean(ctx?.isDisabled || props.isDisabled)
  const group = useContext(WindowsRadioContext)
  const measured = useMeasure$()
  const segment = useRef<View | null>(null)
  const bindSegment = useCallback(
    (view: View | null) => {
      segment.current = view
      measured.ref(view)
    },
    [measured.ref],
  )

  useEffect(() => void (prepareUIHost(segment.current), applyEscapeProps(segment.current, props), applyUIHostModifiers(segment.current, props)), [props])
  useEffect(() => group?.restore(), [group, selected, disabled, props.value])

  <masonview
    ref={cornerSurface.withRef(bindSegment)}
    id={props.id}
    className={[
      cornerSurface.className,
      'vx-segment',
      selected && 'vx-segment--on',
      disabled && 'vx-segment--disabled',
      props.className,
    ]}
    style={mergeStyle({ display: 'flex' }, props.style)}
  >
    {props.icon != null ? (
      <masonview className="vx-segment-icon" style={{ display: 'flex' }}>
        {props.icon}
      </masonview>
    ) : null}
    {!props.isLabelHidden ? (
      <label className="vx-segment-label" text={props.label ?? props.value} />
    ) : null}
    {group ? (
      <xplatwindowsradio
        className="vx-radio-input-windows"
        style={{
          position: 'absolute',
          width: measured.bounds$.get()?.width ?? 0,
          height: measured.bounds$.get()?.height ?? 0,
        }}
        settings={{ group, value: props.value }}
        isEnabled={!disabled}
        accessibilityLabel={props.label ?? props.value}
      />
    ) : null}
  </masonview>
}
