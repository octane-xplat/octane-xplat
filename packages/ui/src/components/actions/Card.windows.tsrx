/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { styleRecord } from '../../internal/layout/style-merge'
import type { View } from '@nativescript/core'
import { TextSlot } from '../forms/text-slot.tsrx'
import type { CardProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'

/** Card — native slots and explicit padding edges override the theme inset.
 * Windows shorthand setters otherwise lose to class-derived edge values. */
export function Card(props: CardProps): unknown @{
  useCornerSurface(props.corners)

  <masonview
    ref={(v: View | null) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))}
    id={props.id}
    className={[
      'vx-card',
      props.variant && `vx-card--${props.variant}`,
      props.elevation && `vx-card--elev-${props.elevation}`,
      props.className,
    ]}
    style={{
      ...styleRecord(props.style),
      ...(props.padding == null
        ? {}
        : {
            paddingTop: props.padding * 4,
            paddingRight: props.padding * 4,
            paddingBottom: props.padding * 4,
            paddingLeft: props.padding * 4,
          }),
      width: props.width,
      height: props.height,
      maxWidth: props.maxWidth,
    }}
  >
    @if (props.header != null) {
      <masonview className="vx-card-header">
        <TextSlot>{props.header}</TextSlot>
      </masonview>
    }
    <masonview className="vx-card-body">
      <TextSlot>{props.children}</TextSlot>
    </masonview>
    @if (props.footer != null) {
      <masonview className="vx-card-footer">
        <TextSlot>{props.footer}</TextSlot>
      </masonview>
    }
  </masonview>
}
