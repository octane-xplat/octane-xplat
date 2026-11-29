/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import type { ColorSwatchProps } from '../../props'
import { nativeAccessibilityRole } from '../../internal/accessibility/native-accessibility'
import { normalizeHex } from '../../theme/color'

/** Small color chip. */
export function ColorSwatch(props: ColorSwatchProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const size = props.size ?? 24
  const color = normalizeHex(props.color) ?? '#000000'

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    testID={props.testID}
    className={[cornerSurface.className, 'vx-color-swatch', props.className]}
    style={mergeStyle(
      {
        display: 'flex',
        width: size,
        height: size,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.15)',
        backgroundColor: color,
      },
      styleRecord(props.style),
    )}
    accessibilityRole={nativeAccessibilityRole('image')}
    accessibilityLabel={props.accessibilityLabel ?? color}
  />
}
