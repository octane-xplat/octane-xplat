/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { SeparatorProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { JSX } from 'octane/jsx-runtime'

/** Separator — hairline rule (exported as `Divider`). `orientation` picks
 *  the axis; `variant` the stroke weight; `label` centers text between two
 *  rule segments; `isFullBleed` escapes the parent's inline padding. */
export function Separator(props: SeparatorProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)
  const vertical = props.orientation === 'vertical'
  const classes = [
    cornerSurface.className,
    'vx-separator',
    vertical ? 'vx-separator--v' : 'vx-separator--h',
    props.variant === 'strong' && 'vx-separator--strong',
    props.isFullBleed && 'vx-separator--bleed',
    props.className,
  ]

  @if (props.label != null) {
    <div
      ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
      id={props.id}
      role="separator"
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      className={[...classes, 'vx-separator--labeled']}
      style={props.style}
    >
      <span className="vx-separator-rule" />
      <span className="vx-separator-label">{props.label}</span>
      <span className="vx-separator-rule" />
    </div>
  } @else {
    <div
      ref={cornerSurface.withRef((e: any) => applyEscapeProps(e, props))}
      id={props.id}
      role="separator"
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      className={classes}
      style={props.style}
    />
  }
}
