/** @jsxImportSource @octane-xplat/jsx */
import './SmoothCorners.css'
import { useMemo } from 'octane'
import { layoutChildProps } from '../layout-child'
import { useGtkCornerHost, type GtkCornerDecoration } from './host.gtk.tsrx'
import type { SmoothCornersProps } from './props'
import { colorChannels, validateSurfaceProps } from './validation'

/** Paint and clip on the existing GTK Mason view. */
export function SmoothCorners(props: SmoothCornersProps): unknown @{
  validateSurfaceProps(props, 'gtk')

  const { border, shadow } = props
  const decoration = useMemo<GtkCornerDecoration>(() => {
    if (!shadow) {
      return { border }
    }
    const [red, green, blue, alpha] = colorChannels(shadow.color ?? '#000')
    return {
      border,
      shadow: {
        color: `rgba(${red}, ${green}, ${blue}, ${alpha / 255 * (shadow.opacity ?? 0.35)})`,
        offsetX: shadow.offsetX ?? 0,
        offsetY: shadow.offsetY ?? 0,
        blur: shadow.blur ?? 0,
        spread: shadow.spread ?? 0,
      },
    }
  }, [border, shadow])
  const ref = useGtkCornerHost(props.corners, decoration)

  <masonview
    id={props.id}
    className={['vx-smooth-corners', props.className]}
    {...layoutChildProps(props)}
    {ref}
  >
    {props.children}
  </masonview>
}
