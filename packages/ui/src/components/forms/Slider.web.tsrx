/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import 'octane/signals'
import { useEffect, useRef, useState } from 'octane'
import type { SliderProps } from '../../props'
import { useMeasure$ } from '../layout/useMeasure.web.tsrx'
import { useTooltip } from '../overlays/use-tooltip.web.tsrx'
import { useControlPan } from '../../gestures/control.tsrx'
import type { ControlPanNotification } from '../../gestures/control-types'
import { applyWebProps } from '../../internal/platform/platformProps.web'
import { useFieldControlProps } from './field-context'
import { FormField } from './FormField.web.tsrx'
import { useId } from 'octane'
import type { JSX } from 'octane/jsx-runtime'

/** Self-drawn slider — track + fill + thumb(s) in a relative host.
 *  `value` accepts a single number or a `[low, high]` range (two thumbs,
 *  drag adjusts the nearest). `marks` draw labeled stops; `formatValue`
 *  renders the readout when `valueDisplay` asks for it. Drag anywhere on
 *  the widget adjusts by delta. */
export function Slider(inputProps: SliderProps): JSX.Element @{
  const cornerSurface = useCornerSurface(inputProps.corners)

  const props = useFieldControlProps(inputProps)
  const host = useRef<HTMLElement | null>(null)
  const measure = useMeasure$()
  const drag = useRef<{ lo0: number; hi0: number; which: 'lo' | 'hi' } | null>(null)
  const [internal, setInternal] = useState(props.defaultValue ?? props.min ?? props.minValue ?? 0)
  const tooltip = useTooltip({
    isEnabled: props.valueDisplay === 'tooltip' && !props.disabled && !props.isDisabled,
    delay: 0,
  })

  const generatedId = useId()
  const controlId = props.id ?? generatedId

  const min = props.min ?? props.minValue ?? 0
  const max = props.max ?? props.maxValue ?? 100
  const isRange = Array.isArray(props.value ?? internal)
  const raw = props.value ?? internal
  const lo = Array.isArray(raw)
    ? Math.min(max, Math.max(min, raw[0]))
    : Math.min(max, Math.max(min, raw))

  const hi = Array.isArray(raw) ? Math.min(max, Math.max(min, raw[1])) : lo
  const disabled = Boolean(props.disabled || props.isDisabled)
  const blocked = disabled || props.isReadOnly
  const width = measure.bounds$.get()?.width ?? 0
  const step = props.step ?? 0
  const snap = (n: number) =>
    n <= min ? min : n >= max ? max : step > 0 ? min + Math.round((n - min) / step) * step : n

  const ratio = (n: number) => (max === min ? 0 : (n - min) / (max - min))
  const fmt = (n: number) => (props.formatValue ? props.formatValue(n) : String(n))
  const readout = isRange ? `${fmt(lo)} – ${fmt(hi)}` : fmt(lo)

  const emit = (next: number | [number, number]) => {
    if (props.value === undefined) {
      setInternal(next)
    }

    props.onValueChange?.(next)
  }

  const move = (which: 'lo' | 'hi', next: number) => {
    if (isRange) {
      const clamped = Math.min(max, Math.max(min, snap(next)))
      const pair: [number, number] =
        which === 'lo' ? [Math.min(clamped, hi), hi] : [lo, Math.max(clamped, lo)]

      if (pair[0] !== lo || pair[1] !== hi) {
        emit(pair)
      }

      return pair
    }

    const clamped = Math.min(max, Math.max(min, snap(next)))

    if (clamped !== hi) {
      emit(clamped)
    }

    return clamped
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (blocked || event.defaultPrevented) {
      return
    }

    const current = hi
    const delta = step > 0 ? step : (max - min) / 100
    let next: number | undefined

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        next = current + delta
        break
      case 'ArrowLeft':
      case 'ArrowDown':
        next = current - delta
        break
      case 'Home':
        next = min
        break
      case 'End':
        next = max
        break
      default:
        return
    }

    event.preventDefault()
    move('hi', next)
  }

  const input = useControlPan({ axis: 'x', enabled: !blocked }, (e: ControlPanNotification) => {
    if (blocked && e.phase !== 'finish') {
      return
    }

    if (e.phase === 'start') {
      const frac = width > 0 ? (e.startLocal?.x ?? 0) / width : 0
      const at = min + frac * (max - min)
      const which = isRange && Math.abs(at - lo) <= Math.abs(at - hi) ? 'lo' : 'hi'

      drag.current = { lo0: lo, hi0: hi, which }
      return
    }

    if (!drag.current || !width) {
      return
    }

    if (e.phase === 'update') {
      const base = drag.current.which === 'lo' ? drag.current.lo0 : drag.current.hi0
      const next = base + (e.translation.x / width) * (max - min)

      move(drag.current.which, next)
    } else {
      drag.current = null
    }
  })

  const needsChrome =
    props.label != null ||
    props.description != null ||
    props.status != null ||
    props.isRequired ||
    props.isOptional

  const sliderEl = (
    <div
      id={controlId}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={onKeyDown}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={hi}
      aria-valuetext={readout}
      aria-disabled={disabled || undefined}
      aria-readonly={props.isReadOnly || undefined}
      aria-label={props.ariaLabel}
      aria-labelledby={props.ariaLabelledBy}
      className={[
        cornerSurface.className,
        'vx-slider',
        isRange && 'vx-slider--range',
        disabled && 'vx-slider--disabled',
        props.size && `vx-slider--size-${props.size}`,
        props.className,
      ]}
      style={props.style}
      ref={cornerSurface.withRef((el: any) => {
        host.current = el
        input.ref(el)
        measure.ref(el)
        tooltip.interactionRef(el)
        applyWebProps(el, props.web)
      })}
    >
      <div className="vx-slider-track" aria-hidden="true" />
      <div
        className="vx-slider-fill"
        style={{
          left: isRange ? ratio(lo) * width : 0,
          width: (ratio(hi) - (isRange ? ratio(lo) : 0)) * width,
        }}
        aria-hidden="true"
      />
      <div
        className="vx-slider-thumb"
        ref={tooltip.positionRef}
        style={{ left: ratio(hi) * width }}
        aria-hidden="true"
      />
      @if (isRange) {
        <div
          className="vx-slider-thumb vx-slider-thumb--lo"
          style={{ left: ratio(lo) * width }}
          aria-hidden="true"
        />
      }
      {(props.marks ?? []).map((m) => (
        <div
          key={m.value}
          className="vx-slider-mark"
          style={{ left: ratio(m.value) * width }}
          aria-hidden="true"
        >
          @if (m.label != null) {
            <span className="vx-slider-mark-label">{m.label}</span>
          }
        </div>
      ))}
      {tooltip.renderTooltip(readout)}
      @if (props.valueDisplay === 'text') {
        <span className="vx-slider-value">{readout}</span>
      }
    </div>
  )

  if (!needsChrome) {
    return sliderEl
  }

  return (
    <FormField
      inputID={controlId}
      label={props.label}
      description={props.description}
      status={props.status}
      isRequired={props.isRequired}
      isOptional={props.isOptional}
      isLabelHidden={props.isLabelHidden}
      isDisabled={props.isDisabled}
      disabledMessage={props.disabledMessage}
      width={props.width}
    >
      {sliderEl}
    </FormField>
  )
}
