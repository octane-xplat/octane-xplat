/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { MeterProps } from '../../props'
import { meterRange } from './meter-math'
import type { JSX } from 'octane/jsx-runtime'

export function Meter(props: MeterProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const min = props.minValue ?? 0
  const max = props.maxValue ?? props.max ?? 100
  const { min: rangeMin, max: rangeMax, value, ratio } = meterRange(props.value, min, max)
  const size = props.size ?? 24
  const strokeWidth = Math.max(0, Math.min(props.strokeWidth ?? 3, size))
  const color = props.color ?? '#3376cc'
  const trackColor = props.trackColor ?? '#e1ecf7'
  const sweep = ratio * 360
  const ringStyle = {
    position: 'absolute' as const,
    inset: 0,
    borderRadius: '50%',
    backgroundImage: `conic-gradient(${color} 0deg ${sweep}deg, ${trackColor} ${sweep}deg 360deg)`,
    mask: `radial-gradient(circle, transparent calc(50% - ${strokeWidth}px), #000 calc(50% - ${strokeWidth}px + 0.5px))`,
    WebkitMask: `radial-gradient(circle, transparent calc(50% - ${strokeWidth}px), #000 calc(50% - ${strokeWidth}px + 0.5px))`,
  }

  <div
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-meter', props.className]}
    style={mergeStyle(
      { display: 'grid', placeItems: 'center', position: 'relative', width: size, height: size },
      props.style,
    )}
    role="meter progressbar"
    aria-label={props.accessibilityLabel}
    aria-valuemin={rangeMin}
    aria-valuemax={rangeMax}
    aria-valuenow={value}
    aria-valuetext={props.valueLabel}
  >
    <div aria-hidden="true" style={ringStyle} />
    <div style={{ position: 'relative' }}>{props.children}</div>
  </div>
}
