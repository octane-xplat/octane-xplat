/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { SafeAreaProps } from '../../props'
export function SafeArea(props: SafeAreaProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-safe-area', props.className]}
    style={props.style}
  >
    {props.children}
  </masonview>
}
