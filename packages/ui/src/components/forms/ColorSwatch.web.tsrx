/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { ColorSwatchProps } from '../../props'
import { normalizeHex } from '../../theme/color'

import type { JSX } from 'octane/jsx-runtime'

/** Small color chip. */
export function ColorSwatch(props: ColorSwatchProps): JSX.Element {
  const cornerSurface = useCornerSurface(props.corners)
  const size = props.size ?? 24
  const color = normalizeHex(props.color) ?? '#000000'

  return (
    <div
      ref={cornerSurface.ref}
      id={props.id}
      data-testid={props.testID}
      role="img"
      aria-label={props.accessibilityLabel ?? color}
      className={[cornerSurface.className, 'vx-color-swatch', props.className]}
      style={{ width: size, height: size, backgroundColor: color }}
    />
  )
}
