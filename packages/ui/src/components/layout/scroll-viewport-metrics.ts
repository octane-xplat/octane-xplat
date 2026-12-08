import type { ScrollViewportAxisMetrics } from '../../props'

export function scrollViewportAxisMetrics(
  offset: unknown,
  viewportExtent: unknown,
  contentExtent: unknown,
): ScrollViewportAxisMetrics | null {
  if (
    typeof offset !== 'number' ||
    !Number.isFinite(offset) ||
    typeof viewportExtent !== 'number' ||
    !Number.isFinite(viewportExtent) ||
    viewportExtent <= 0 ||
    typeof contentExtent !== 'number' ||
    !Number.isFinite(contentExtent) ||
    contentExtent < 0
  ) {
    return null
  }
  return {
    offset: Math.max(0, Math.min(offset, Math.max(0, contentExtent - viewportExtent))),
    viewportExtent,
    contentExtent,
  }
}
