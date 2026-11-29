/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { useMemo, useId } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { InputGroupProps, InputGroupTextProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { applyWebProps } from '../../internal/platform/platformProps.web'
import { FormField } from './FormField.web.tsrx'
import { InputGroupProvider } from './input-group-context'
import { SizeProvider, useSize } from '../layout/size-context'
import type { JSX } from 'octane/jsx-runtime'

/** InputGroup — a labeled, visually joined input surface: the `Field`
 *  carries label/description/status with `isGroupLabel` so the label ids
 *  feed the inner `role="group"` element's aria-labelledby; members read
 *  `useInputGroup()` and drop their own borders into the shared skin. */
export function InputGroup(props: InputGroupProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const groupId = useId()
  const labelId = `${groupId}-label`
  const descriptionId = props.description != null ? `${groupId}-description` : undefined
  const statusId = props.status?.message != null ? `${groupId}-status` : undefined
  const size = useSize(props.size, 'md')
  const group = { isDisabled: props.isDisabled, size }

  const forwardedRef = useMemo(
    () =>
      refList((e: any) => {
        if (e) {
          applyEscapeProps(e, props)
          applyWebProps(e, props.web)
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <FormField
    label={props.label}
    isLabelHidden={props.isLabelHidden}
    isGroupLabel={true}
    labelID={labelId}
    description={props.description}
    descriptionID={descriptionId}
    status={props.status}
    statusID={statusId}
    isDisabled={props.isDisabled}
    isRequired={props.isRequired}
    isOptional={props.isOptional}
    size={size}
    labelTooltip={props.labelTooltip}
    id={props.id}
    className={props.className}
    style={props.style}
    web={props.web}
  >
    <InputGroupProvider value={group}>
      <SizeProvider value={size}>
        <div
          ref={cornerSurface.withRef(forwardedRef)}
          className={[
            cornerSurface.className,
            'vx-inputgroup',
            props.isDisabled ? 'vx-inputgroup--disabled' : undefined,
            props.status ? `vx-inputgroup--status-${props.status.type}` : undefined,
            `vx-inputgroup--size-${size}`,
          ]}
          role="group"
          aria-labelledby={labelId}
          aria-describedby={[descriptionId, statusId].filter(Boolean).join(' ') || undefined}
          aria-disabled={props.isDisabled || undefined}
          aria-invalid={props.status?.type === 'error' || undefined}
        >
          {props.children}
        </div>
      </SizeProvider>
    </InputGroupProvider>
  </FormField>
}

/** InputGroupText — a prefix/suffix segment ('$', 'https://', units) inside
 *  an InputGroup. Non-interactive chrome; keeps the group's shared surface
 *  but only draws its own edge borders. */
export function InputGroupText(props: InputGroupTextProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const forwardedRef = useMemo(
    () =>
      refList((e: any) => {
        if (e) {
          applyEscapeProps(e, props)
          applyWebProps(e, props.web)
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <span
    id={props.id}
    ref={cornerSurface.withRef(forwardedRef)}
    className={[cornerSurface.className, 'vx-inputgroup-text', props.className]}
    style={props.style}
  >
    {props.children}
  </span>
}
