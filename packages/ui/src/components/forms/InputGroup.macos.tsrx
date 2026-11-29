/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMemo, useId } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { InputGroupProps, InputGroupTextProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { FormField } from './FormField.macos.tsrx'
import { InputGroupProvider } from './input-group-context'
import { SizeProvider, useSize } from '../layout/size-context'

/** InputGroup — labeled joined input surface; members flatten their own
 *  chrome via `useInputGroup()`. */
export function InputGroup(props: InputGroupProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const groupId = useId()
  const size = useSize(props.size, 'md')
  const group = { isDisabled: props.isDisabled, size }

  const forwardedRef = useMemo(
    () =>
      refList((v: any) => {
        if (v) {
          void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <FormField
    label={props.label}
    isLabelHidden={props.isLabelHidden}
    isGroupLabel={true}
    labelID={`${groupId}-label`}
    description={props.description}
    descriptionID={props.description != null ? `${groupId}-description` : undefined}
    status={props.status}
    statusID={props.status?.message != null ? `${groupId}-status` : undefined}
    isDisabled={props.isDisabled}
    isRequired={props.isRequired}
    isOptional={props.isOptional}
    size={size}
    labelTooltip={props.labelTooltip}
    id={props.id}
    className={props.className}
    style={props.style}
  >
    <InputGroupProvider value={group}>
      <SizeProvider value={size}>
        <masonview
          ref={cornerSurface.withRef(forwardedRef)}
          className={[
            cornerSurface.className,
            'vx-inputgroup',
            props.isDisabled && 'vx-inputgroup--disabled',
            props.status && `vx-inputgroup--status-${props.status.type}`,
            `vx-inputgroup--size-${size}`,
          ]}
          accessibilityState={{ disabled: props.isDisabled }}
          style={mergeStyle({ flexDirection: 'row', alignItems: 'stretch' }, { display: 'flex' })}
        >
          {props.children}
        </masonview>
      </SizeProvider>
    </InputGroupProvider>
  </FormField>
}

export function InputGroupText(props: InputGroupTextProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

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
    ref={cornerSurface.withRef(forwardedRef)}
    className={[cornerSurface.className, 'vx-inputgroup-text', props.className]}
    style={mergeStyle(
      { justifyContent: 'center', alignItems: 'center' },
      mergeStyle({ display: 'flex' }, props.style),
    )}
  >
    {typeof props.children === 'string' ? <label text={props.children} /> : props.children}
  </masonview>
}
