import type { NSScrollView } from '@octane-xplat/platform/macos'

export function isLogViewportAtEnd(viewport: unknown): boolean {
  // The mounted ScrollableArea handle owns an NSScrollView on AppKit.
  const scrollView = viewport as NSScrollView | undefined
  const clip = scrollView?.contentView?.bounds
  const document = scrollView?.documentView

  if (!clip || !document) {
    return false
  }

  const maxOffset = Math.max(0, document.frame.size.height - clip.size.height)
  const distanceFromEnd = document.flipped ? maxOffset - clip.origin.y : clip.origin.y

  return distanceFromEnd <= 1
}
