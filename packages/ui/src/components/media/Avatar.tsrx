/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import type {
  AvatarProps,
  AvatarSize,
  AvatarStatusDotProps,
  AvatarStatusDotVariant,
} from '../../props'

import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { Image } from './Image.tsrx'

/** Avatar — circular image with a text fallback when `src` is absent.
 *  `size` sets the square + border-radius inline so the circle is identical
 *  across targets. */
const namedSizes: Record<string, number> = { xsm: 16, sm: 24, md: 32, lg: 40, xl: 48 }
const px = (s: AvatarSize | undefined) =>
  s == null ? 32 : typeof s === 'number' ? s : (namedSizes[s] ?? 32)

const initials = (name: string) => {
  const p = name.trim().split(/\s+/)

  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()
}

/** AvatarStatusDot — status dot overlay part (Astryx). */
export function AvatarStatusDot(props: AvatarStatusDotProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[
      cornerSurface.className,
      'vx-avatar-status',
      `vx-statusdot--${props.variant ?? 'neutral'}`,
      props.className,
    ]}
    style={props.style}
    accessibilityLabel={props.label ?? props.variant ?? 'status'}
  />
}

/** Identity avatar — image or initials with optional status affordance. */
export function Avatar(props: AvatarProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const size = px(props.size)
  const box = { width: size, height: size, borderRadius: size / 2 }
  const label = props.alt ?? props.name
  const fb = props.fallback ?? (props.name ? initials(props.name) : '')

  <masonview
    ref={cornerSurface.withRef((v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)))}
    id={props.id}
    className={[cornerSurface.className, 'vx-avatar', props.className]}
    style={mergeStyle({ display: 'flex' }, { ...styleRecord(props.style), ...box })}
    accessibilityLabel={label}
  >
    {props.src ? (
      <Image
        className="vx-avatar-img"
        src={props.src}
        alt={label}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    ) : (
      <label className="vx-avatar-fallback" text={fb} />
    )}
    {props.status ? (
      typeof props.status === 'string' ? (
        <AvatarStatusDot
          variant={props.status as AvatarStatusDotVariant}
          label={props.name ? `${props.name} is ${props.status}` : undefined}
        />
      ) : (
        props.status
      )
    ) : null}
  </masonview>
}
