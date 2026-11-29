/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { FieldGroupProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { JSX } from 'octane/jsx-runtime'

/** FieldGroup — labeled group of related fields. */
export function FieldGroup(props: FieldGroupProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  <div
    ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
    id={props.id}
    className={[cornerSurface.className, 'vx-fieldgroup', props.className]}
    style={props.style}
    role="group"
    aria-label={props.label}
  >
    @if (props.label != null) {
      <span className="vx-fieldgroup-label">{props.label}</span>
    }
    {props.children}
  </div>
}
