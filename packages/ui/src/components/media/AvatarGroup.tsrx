/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import type { AvatarGroupProps, AvatarGroupOverflowProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { toChildArray, mapChildren } from '../../internal/rendering/child-array'
import { Avatar } from './Avatar.tsrx'

/** AvatarGroup — row of overlapping avatars. `max` collapses the rest into
 *  a `+N` avatar. Overlap is one-third of `size`, applied per-item so it
 *  works identically without relying on sibling CSS selectors. */
export function AvatarGroup(props: AvatarGroupProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const size = props.size ?? 32
  const children = typeof props.children === 'function' ? [] : toChildArray(props.children)
  const shown = props.max != null ? children.slice(0, props.max) : children
  const overflow = children.length - shown.length
  const itemStyle = (i: number) => (i === 0 ? undefined : { marginLeft: -size / 3 })

  <masonview
    ref={cornerSurface.withRef((v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)))}
    id={props.id}
    className={[cornerSurface.className, 'vx-avatar-group', props.className]}
    style={mergeStyle({ display: 'flex' }, props.style)}
  >
    {typeof props.children === 'function'
      ? props.children
      : mapChildren(shown, (child: any, i: number) => (
          <masonview
            className="vx-avatar-group-item"
            style={mergeStyle({ display: 'flex' }, itemStyle(i))}
          >
            {child}
          </masonview>
        ))}
    {overflow > 0 ? (
      <masonview
        className="vx-avatar-group-item"
        style={mergeStyle({ display: 'flex' }, itemStyle(shown.length))}
      >
        <Avatar fallback={`+${overflow}`} size={size} />
      </masonview>
    ) : null}
  </masonview>
}

/** AvatarGroupOverflow — the `+N` counter part (Astryx). */
export function AvatarGroupOverflow(props: AvatarGroupOverflowProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const size = typeof props.size === 'number' ? props.size : 32

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-avatar-overflow', props.className]}
    style={mergeStyle(
      { width: size, height: size, borderRadius: size / 2 },
      styleRecord(props.style),
    )}
  >
    <label text={typeof props.label === 'string' ? props.label : `+${props.count ?? 0}`} />
  </masonview>
}
