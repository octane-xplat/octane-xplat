/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { useState } from 'octane'
import type { InputNumberProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { Icon } from '../media/Icon.web.tsrx'
import { useFieldControlProps } from './field-context'
import { TextInput } from './TextInput.web.tsrx'
import { Pressable } from '../actions/Pressable.web.tsrx'
import type { JSX } from 'octane/jsx-runtime'

/** InputNumber — normalized number field with −/+ steppers. `units` draws a
 *  trailing suffix; `formatValue` renders the committed value; `hasClear`
 *  adds a reset affordance. `hasNumberSteppers` gates the buttons
 *  (default shown). */
export function InputNumber(props: InputNumberProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const { size } = useFieldControlProps(props)
  const [internal, setInternal] = useState(props.defaultValue)
  const controlled = props.value !== undefined
  const value = controlled ? props.value : internal
  const isBlocked = props.isDisabled || props.isReadOnly
  const showSteppers = props.hasNumberSteppers !== false

  const clamp = (n: number) => Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, n))

  const setValue = (n: number | null) => {
    if (isBlocked) {
      return
    }

    if (!controlled) {
      setInternal(n)
    }

    props.onValueChange?.(n)
  }

  const stepBy = (dir: number) => {
    if (isBlocked) {
      return
    }

    setValue(clamp((value ?? 0) + dir * (props.step ?? 1)))
  }

  const clear = () => {
    if (isBlocked) {
      return
    }

    setValue(null)
    props.onClear?.()
  }

  const display = value == null ? '' : props.formatValue ? props.formatValue(value) : String(value)

  <div
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    id={props.id}
    aria-disabled={props.isDisabled || undefined}
    aria-readonly={props.isReadOnly || undefined}
    aria-busy={props.isLoading || undefined}
    className={[
      cornerSurface.className,
      'vx-inputnumber',
      props.isDisabled ? 'vx-inputnumber--disabled' : undefined,
      props.isReadOnly ? 'vx-inputnumber--readonly' : undefined,
      props.isLoading ? 'vx-inputnumber--loading' : undefined,
      props.status ? `vx-inputnumber--status-${props.status.type}` : undefined,
      `vx-inputnumber--size-${size}`,
      props.className,
    ]}
    style={props.style}
  >
    {showSteppers ? (
      <Pressable
        className="vx-inputnumber-step"
        disabled={isBlocked}
        onPress={() => stepBy(-1)}
        accessibilityLabel="Decrement"
      >
        <Icon name="xplat-minus" size={14} />
      </Pressable>
    ) : null}
    <TextInput
      className="vx-inputnumber-field"
      keyboardType="decimal"
      size={size}
      isDisabled={props.isDisabled}
      isReadOnly={props.isReadOnly}
      placeholder={props.placeholder}
      value={display}
      onChange={(text: string) => {
        const n = parseFloat(text)

        if (text === '') {
          setValue(null)
        } else if (!isNaN(n)) {
          setValue(clamp(n))
        }
      }}
    />
    {props.units != null ? (
      <span className="vx-inputnumber-units" aria-hidden="true">
        {props.units}
      </span>
    ) : null}
    {showSteppers ? (
      <Pressable
        className="vx-inputnumber-step"
        disabled={isBlocked}
        onPress={() => stepBy(1)}
        accessibilityLabel="Increment"
      >
        <Icon name="xplat-plus" size={14} />
      </Pressable>
    ) : null}
    {props.hasClear && value != null && !isBlocked ? (
      <button
        type="button"
        className="vx-inputnumber-clear"
        aria-label="Clear value"
        onClick={clear}
      >
        <Icon name="xplat-clear" size={12} />
      </button>
    ) : null}
  </div>
}
