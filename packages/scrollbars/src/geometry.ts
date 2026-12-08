import type { ScrollbarAxisMetrics } from './props.ts'

export function clamp(value: number, maximum: number): number {
  return Math.max(0, Math.min(value, maximum))
}

export function thumbGeometry(
  metrics: ScrollbarAxisMetrics,
  track: number,
): {
  length: number
  travel: number
  maximum: number
  position: number
} {
  const maximum = Math.max(0, metrics.contentExtent - metrics.viewportExtent)
  const proportional =
    metrics.contentExtent > 0 ? (track * metrics.viewportExtent) / metrics.contentExtent : track
  const length = Math.min(track, Math.max(24, proportional))
  const travel = track - length
  const position = maximum > 0 ? (clamp(metrics.offset, maximum) / maximum) * travel : 0
  return { length, travel, maximum, position }
}
