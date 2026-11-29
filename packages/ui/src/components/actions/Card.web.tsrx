/** @jsxImportSource @octane-xplat/jsx/dom */
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import { useCornerHost } from '@octane-xplat/smooth-corners/host'
import type { CardProps } from '../../props'
import { styleRecord } from '../../internal/layout/style-merge'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { JSX } from 'octane/jsx-runtime'

/** Card — container with optional header/footer slots. */
export function Card(props: CardProps): JSX.Element @{
  const cornerRef = useCornerHost(props.corners)
  const ref = useMemo(
    () =>
      refList((host: object | null) => {
        applyEscapeProps(host, props)
      }, cornerRef),
    [cornerRef, props.web],
  )

  <div
    ref={ref}
    id={props.id}
    className={[
      'vx-card',
      props.corners !== undefined && 'vx-corner-host',
      props.variant && `vx-card--${props.variant}`,
      props.elevation && `vx-card--elev-${props.elevation}`,
      props.className,
    ]}
    style={{
      ...styleRecord(props.style),
      padding: props.padding == null ? undefined : props.padding * 4,
      width: props.width,
      height: props.height,
      maxWidth: props.maxWidth,
    }}
  >
    @if (props.header != null) {
      <div className="vx-card-header">{props.header}</div>
    }
    <div className="vx-card-body">{props.children}</div>
    @if (props.footer != null) {
      <div className="vx-card-footer">{props.footer}</div>
    }
  </div>
}
