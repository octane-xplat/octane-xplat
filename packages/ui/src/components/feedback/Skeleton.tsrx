/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { SkeletonProps } from '../../props'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
/** Skeleton — placeholder block; `radius` resolves to dips on native. */
export function Skeleton(props: SkeletonProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const radius =
    props.radius === 'circle'
      ? 9999
      : props.radius === 'rounded'
        ? 6
        : props.radius === 'square'
          ? 0
          : undefined

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-skeleton', props.className]}
    style={mergeStyle(
      { width: props.width, height: props.height, borderRadius: radius },
      styleRecord(props.style),
    )}
  />
}
