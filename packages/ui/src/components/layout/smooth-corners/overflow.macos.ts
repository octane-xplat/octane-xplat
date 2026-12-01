import { coreViewForHost } from '../../../internal/platform/core-view-for-host.macos'

interface OverflowStyle {
  overflow?: unknown
  overflowX?: unknown
  overflowY?: unknown
  on(event: string, apply: () => void): void
  off(event: string, apply: () => void): void
}

export const overflowEvents = ['overflowChange', 'overflowXChange', 'overflowYChange'] as const

export function readOverflowStyle(view: object): OverflowStyle | undefined {
  // The raw AppKit ref has no CSS state. Get the Core owner from the renderer.
  const owner = coreViewForHost(view)
  if (!owner || typeof owner !== 'object' || !('style' in owner)) {
    return undefined
  }

  const style = owner.style
  if (!style || typeof style !== 'object' || !('on' in style) || typeof style.on !== 'function' ||
      !('off' in style) || typeof style.off !== 'function') {
    return undefined
  }
  return style as OverflowStyle
}
