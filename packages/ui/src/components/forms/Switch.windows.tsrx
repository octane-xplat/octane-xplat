/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import 'octane/signals'
import { useCallback, useContext, useEffect, useRef, useState } from 'octane'
import type { View } from '@nativescript/core'
import type { SwitchProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { FieldContext, useFieldControlProps } from './field-context'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMeasure$ } from '../layout/useMeasure.tsrx'
import './switch-control'
import './Switch.windows.css'

/** Shared track and thumb, with WinUI owning keyboard input and TogglePattern. */
export function Switch(inputProps: SwitchProps): unknown @{
  const cornerSurface = useCornerSurface(inputProps.corners)

  const props = useFieldControlProps(inputProps)
  const inField = useContext(FieldContext) != null
  const [internal, setInternal] = useState(props.defaultValue ?? false)
  const [pending, setPending] = useState(false)
  const measured = useMeasure$()
  const trackView = useRef<View | null>(null)
  const bindTrack = useCallback(
    (view: View | null) => {
      trackView.current = view
      measured.ref(view)
    },
    [measured.ref],
  )

  useEffect(() => void (prepareUIHost(trackView.current), applyEscapeProps(trackView.current, props), applyUIHostModifiers(trackView.current, props)), [props])

  const checked = props.value ?? internal
  const isBlocked = props.isDisabled || props.isReadOnly
  const needsChrome =
    !inField && (props.label != null || props.description != null || props.status != null)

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

  // Auto/stretch left this foreign native input with empty WinUI bounds.
  // Use measured dimensions and a local position, which the renderer's default would override in CSS.
  const track = (
    <masonview
      ref={cornerSurface.withRef(bindTrack)}
      id={props.id}
      className={[
        cornerSurface.className,
        'vx-switch',
        checked && 'vx-switch--on',
        props.isDisabled && 'vx-switch--disabled',
        props.isReadOnly && 'vx-switch--readonly',
        (props.isLoading || pending) && 'vx-switch--loading',
        props.status && `vx-switch--status-${props.status.type}`,
        props.size && `vx-switch--size-${props.size}`,
        props.className,
      ]}
      style={mergeStyle({ display: 'flex' }, props.style)}
    >
      <masonview className="vx-switch-thumb" style={{ display: 'flex' }} />
      <xplatwindowstoggle
        className="vx-switch-input-windows"
        style={{
          position: 'absolute',
          width: measured.bounds$.get()?.width ?? 0,
          height: measured.bounds$.get()?.height ?? 0,
        }}
        testID={props.testID ?? ''}
        checked={checked}
        readOnly={props.isReadOnly ?? false}
        isEnabled={!props.isDisabled}
        accessibilityLabel={props.ariaLabel ?? props.fieldLabel ?? props.label}
        accessibilityHint={props.accessibilityHint}
        requestChange={requestChange}
      />
    </masonview>
  )

  const labelCol =
    props.label != null || props.description != null ? (
      <masonview
        style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}
        onTap={isBlocked ? undefined : () => requestChange(!checked)}
      >
        @if (props.label != null) {
          <label className="vx-field-label" text={props.label} />
        }
        @if (props.description != null) {
          <label className="vx-field-description" text={props.description} />
        }
      </masonview>
    ) : null

  const labelFirst = props.labelPosition === 'start'

  @if (needsChrome) {
    <masonview style={{ display: 'flex', flexDirection: 'column' }}>
      <masonview
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          justifyContent: props.labelSpacing === 'spread' ? 'space-between' : 'flex-start',
        }}
      >
        {labelFirst ? labelCol : null}
        {track}
        {!labelFirst ? labelCol : null}
      </masonview>
      @if (props.status?.message != null) {
        <masonview
          className={[
            'vx-field-status',
            `vx-field-status--${props.status.type}`,
            'vx-field-status--detached',
          ]}
        >
          <label text={props.status.message} />
        </masonview>
      }
    </masonview>
  } @else {
    <>{track}</>
  }
}
