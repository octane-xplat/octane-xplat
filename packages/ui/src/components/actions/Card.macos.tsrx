/** @jsxImportSource @octane-xplat/jsx */
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { styleRecord } from '../../internal/layout/style-merge'
import type { CardProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'

/** Card — container with optional header/footer slots. */
export function Card(props: CardProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)
  const ref = useMemo(
    () =>
      refList((host: object | null) => {
        void (prepareUIHost(host), applyEscapeProps(host, props), applyUIHostModifiers(host, props))
      }),
    [props.ios, props.android, props.web],
  )

  <masonview
    ref={cornerSurface.withRef(ref)}
    id={props.id}
    className={[
      'vx-card',
      cornerSurface.className,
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
        {props.header}
      </masonview>
    }
    <masonview className="vx-card-body">
      {props.children}
    </masonview>
    @if (props.footer != null) {
      <masonview className="vx-card-footer">
        {props.footer}
      </masonview>
    }
  </masonview>
}
