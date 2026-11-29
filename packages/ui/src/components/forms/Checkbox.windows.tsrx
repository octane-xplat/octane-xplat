/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import 'octane/signals'
import { useCallback, useContext, useEffect, useRef, useState } from 'octane'
import type { View } from '@nativescript/core'
import type { CheckboxProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { FieldContext, useFieldControlProps } from './field-context'
import { CheckboxIndicator, indicatorScope } from '../feedback/indicators'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useIndicator } from '../feedback/use-indicator.tsrx'
import { useMeasure$ } from '../layout/useMeasure.tsrx'
import './checkbox-control'
import './Checkbox.windows.css'

/** Shared indicator and label, with WinUI owning focus and TogglePattern. */
export function Checkbox(inputProps: CheckboxProps): unknown @{
  const cornerSurface = useCornerSurface(inputProps.corners)

  const props = useFieldControlProps(inputProps)
  const inField = useContext(FieldContext) != null
  const [internal, setInternal] = useState(props.defaultValue ?? false)
  const [pending, setPending] = useState(false)
  const resolved = props.value ?? internal
  const checked = resolved === true
  const indeterminate = resolved === 'indeterminate'
  const isBlocked = props.isDisabled || props.isReadOnly
  const Ind = useIndicator('checkbox') ?? CheckboxIndicator
  const measured = useMeasure$()
  const rowView = useRef<View | null>(null)
  const bindRow = useCallback(
    (view: View | null) => {
      rowView.current = view
      measured.ref(view)
    },
    [measured.ref],
  )

  useEffect(() => void (prepareUIHost(rowView.current), applyEscapeProps(rowView.current, props), applyUIHostModifiers(rowView.current, props)), [props])

  const requestChange = (next: boolean) => {
    if (isBlocked) {
      return
    }

    if (props.value === undefined) {
      setInternal(next)
    }

    props.onChange?.(next)
    if (!props.changeAction) {
      return
    }

    const previous = checked

    setPending(true)
    Promise.resolve(props.changeAction(next)).then(
      () => setPending(false),
      () => {
        if (props.value === undefined) {
          setInternal(previous)
        }

        props.onChange?.(previous)
        setPending(false)
      },
    )
  }

  // As in Switch, foreign WinUI input needs finite measured bounds and a local position.
  const row = (
    <masonview
      ref={cornerSurface.withRef(bindRow)}
      id={props.id}
      className={[
        cornerSurface.className,
        'vx-checkbox-row',
        indicatorScope,
        checked && 'vx-checkbox--on',
        props.isDisabled && 'vx-checkbox--disabled',
        props.isReadOnly && 'vx-checkbox--readonly',
        (props.isLoading || pending) && 'vx-checkbox--loading',
        props.status && `vx-checkbox--status-${props.status.type}`,
        props.size && `vx-checkbox--size-${props.size}`,
        props.className,
      ]}
      style={mergeStyle({ display: 'flex' }, props.style)}
    >
      <Ind
        state={indeterminate ? 'indeterminate' : checked ? 'checked' : 'unchecked'}
        size={props.size === 'sm' ? 'sm' : 'md'}
        isDisabled={props.isDisabled}
      />
      @if (
        (!props.isLabelHidden && props.label != null) ||
        (!inField && props.description != null)
      ) {
        <masonview style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          @if (!props.isLabelHidden && props.label != null) {
            <label className="vx-checkbox-label" text={props.label} />
          }
          @if (!inField && props.description != null) {
            <label className="vx-field-description" text={props.description} />
          }
        </masonview>
      }
      <xplatwindowscheckbox
        className="vx-checkbox-input-windows"
        style={{
          position: 'absolute',
          width: measured.bounds$.get()?.width ?? 0,
          height: measured.bounds$.get()?.height ?? 0,
        }}
        testID={props.testID ?? ''}
        checked={resolved}
        readOnly={props.isReadOnly ?? false}
        isEnabled={!props.isDisabled}
        accessibilityLabel={props.ariaLabel ?? props.fieldLabel ?? props.label}
        accessibilityHint={props.accessibilityHint}
        requestChange={requestChange}
      />
    </masonview>
  )

  @if (!inField && props.status?.message != null) {
    <masonview style={{ display: 'flex', flexDirection: 'column' }}>
      {row}
      <masonview
        className={[
          'vx-field-status',
          `vx-field-status--${props.status.type}`,
          'vx-field-status--detached',
        ]}
      >
        <label text={props.status.message} />
      </masonview>
    </masonview>
  } @else {
    <>{row}</>
  }
}
