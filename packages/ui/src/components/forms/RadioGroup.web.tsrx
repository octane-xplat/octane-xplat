/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { useState } from 'octane'
import type { RadioGroupProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { useFieldControlProps } from './field-context'
import { RadioIndicator, indicatorScope } from '../feedback/indicators'
import { useIndicator } from '../feedback/use-indicator.tsrx'
import { RadioListProvider } from './option-list-contexts'
import type { JSX } from 'octane/jsx-runtime'

/** Self-drawn radio group — dot options in a column (or row with
 *  `horizontal`). Options come from the `options` prop or `RadioListItem`
 *  children (Astryx child part); both share the radiogroup contract. */
export function RadioGroup(inputProps: RadioGroupProps): JSX.Element @{
  const cornerSurface = useCornerSurface(inputProps.corners)

  const props = useFieldControlProps(inputProps)
  const [internal, setInternal] = useState(props.defaultValue)
  const current = props.value ?? internal
  const isBlocked = props.isDisabled || props.isReadOnly
  const Ind = useIndicator('radio') ?? RadioIndicator
  const select = (value: string) => {
    if (props.value === undefined) {
      setInternal(value)
    }

    props.onValueChange?.(value)
  }

  const ctx = {
    selected: current as string | undefined,
    select,
    isDisabled: props.isDisabled,
    isReadOnly: props.isReadOnly,
    size: props.size,
  }

  <div
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    id={props.id}
    role="radiogroup"
    aria-label={props.ariaLabel}
    aria-labelledby={props.ariaLabelledBy}
    aria-describedby={props.ariaDescribedBy}
    aria-description={props.ariaDescription}
    aria-disabled={props.isDisabled || undefined}
    aria-readonly={props.isReadOnly || undefined}
    aria-busy={props.isLoading || undefined}
    aria-required={(props.isRequired && !props.isOptional) || undefined}
    aria-invalid={props.status?.type === 'error' || undefined}
    className={[
      cornerSurface.className,
      'vx-radio-group',
      props.horizontal ? 'vx-radio-group--row' : undefined,
      props.isDisabled ? 'vx-radio-group--disabled' : undefined,
      props.isReadOnly ? 'vx-radio-group--readonly' : undefined,
      props.isLoading ? 'vx-radio-group--loading' : undefined,
      props.status ? `vx-radio-group--status-${props.status.type}` : undefined,
      props.size ? `vx-radio-group--size-${props.size}` : undefined,
      props.className,
    ]}
    style={props.style}
  >
    {(props.options ?? []).map((opt: any) => {
      const selected = current === opt.value
      const disabled = props.isDisabled || opt.isDisabled
      const blocked = disabled || isBlocked

      return (
        <div
          key={opt.value}
          role="radio"
          aria-checked={selected}
          aria-disabled={disabled || undefined}
          aria-readonly={props.isReadOnly || undefined}
          tabIndex={disabled ? undefined : 0}
          className={[
            'vx-radio-row',
            indicatorScope,
            selected ? 'vx-radio--on' : undefined,
            disabled ? 'vx-radio--disabled' : undefined,
            props.isReadOnly ? 'vx-radio--readonly' : undefined,
          ]}
          onClick={blocked ? undefined : () => select(opt.value)}
          onKeyDown={(e: any) => {
            if (blocked) {
              return
            }

            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault()
              select(opt.value)
            }
          }}
        >
          <Ind
            state={selected ? 'checked' : 'unchecked'}
            size={props.size === 'sm' ? 'sm' : 'md'}
            isDisabled={disabled}
          />
          <span className="vx-radio-label-col">
            @if (opt.label != null) {
              <span className="vx-radio-label">{opt.label}</span>
            }
            @if (opt.description != null) {
              <span className="vx-radio-description">{opt.description}</span>
            }
          </span>
          @if (opt.endContent != null) {
            <span className="vx-radio-end">{opt.endContent}</span>
          }
        </div>
      )
    })}
    {props.children != null ? (
      <RadioListProvider value={ctx}>{props.children}</RadioListProvider>
    ) : null}
  </div>
}
