/** @jsxImportSource @octane-xplat/jsx/dom */
import type { ChipProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { Pressable } from './Pressable.web.tsrx'
import type { JSX } from 'octane/jsx-runtime'

/** Chip — small action/filter element with a selected state and an
 *  optional ✕ remove affordance. */
export function Chip(props: ChipProps): JSX.Element @{
  <Pressable
    corners={props.corners}
    id={props.id}
    className={[
      'vx-chip',
      props.selected ? 'vx-chip--on' : undefined,
      props.disabled ? 'vx-chip--disabled' : undefined,
      props.className,
    ]}
    style={props.style}
    disabled={props.disabled}
    onPress={props.onSelect}
    accessibilityLabel={props.accessibilityLabel}
    accessibilityState={{ selected: props.selected, disabled: props.disabled }}
    ios={props.ios}
    android={props.android}
    web={props.web}
  >
    {props.children}
    @if (props.onRemove) {
      <span
        className="vx-chip-remove"
        role="button"
        aria-label="Remove"
        onClick={(e: any) => {
          e.stopPropagation()
          if (!props.disabled) {
            props.onRemove?.()
          }
        }}
      >
        ✕
      </span>
    }
  </Pressable>
}
