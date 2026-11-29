/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { ClickableCardProps } from '../../props'
import { styleRecord } from '../../internal/layout/style-merge'
import { cx } from '@octane-xplat/lib'
import { sanitizeUrl } from '../../routing/safe-url'
import type { JSX } from 'octane/jsx-runtime'

export function ClickableCard(props: ClickableCardProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const className = cx(
    'vx-card',
    'vx-clickable-card',
    `vx-card--${props.variant ?? 'default'}`,
    props.elevation && `vx-card--elev-${props.elevation}`,
    props.isDisabled && 'vx-card--disabled',
    props.className,
  )

  const style = {
    ...styleRecord(props.style),
    padding: (props.padding ?? 4) * 4,
    width: props.width,
    height: props.height,
    maxWidth: props.maxWidth,
  }

  @if (props.href && !props.isDisabled) {
    <a
      ref={cornerSurface.ref}
      id={props.id}
      href={sanitizeUrl(props.href) ?? undefined}
      target={props.target}
      rel={props.target === '_blank' ? 'noreferrer' : undefined}
      aria-label={props.label}
      className={[cornerSurface.className, className]}
      style={style}
      onClick={props.onPress}
    >
      {props.children}
    </a>
  } @else {
    <button
      ref={cornerSurface.ref}
      id={props.id}
      type="button"
      aria-label={props.label}
      disabled={props.isDisabled}
      className={[cornerSurface.className, className]}
      style={style}
      onClick={props.onPress}
    >
      {props.children}
    </button>
  }
}
