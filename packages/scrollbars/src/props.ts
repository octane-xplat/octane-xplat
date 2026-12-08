import type { ScrollableAreaProps, VirtualListHandle } from '@octane-xplat/ui'

export type ScrollbarAxis = 'block' | 'inline'
export type ScrollbarVisibility = 'auto-hide' | 'always'

export interface ScrollbarAxisMetrics {
  offset: number
  viewportExtent: number
  contentExtent: number
}

export interface ScrollbarMetrics {
  block: ScrollbarAxisMetrics | null
  inline: ScrollbarAxisMetrics | null
}

/** A browser viewport and the operations needed by its overlay. */
export interface ScrollbarTarget {
  readonly viewport: HTMLElement
  /** The track is anchored inside this element, which must span scrollable content. */
  readonly content: HTMLElement
  getMetrics(): ScrollbarMetrics
  subscribe(onChange: () => void): () => void
  scrollToOffset(axis: ScrollbarAxis, offset: number): void
}

export interface ScrollbarAppearance {
  /** Show on interaction, or for as long as the axis overflows. */
  visibility?: ScrollbarVisibility
  trackClassName?: string
  thumbClassName?: string
}

export interface ScrollbarsProps extends ScrollbarAppearance {
  /** Current target, or null until the viewport mounts. */
  target: ScrollbarTarget | null
  /** Accessible name shared by the two axis controls. */
  label: string
}

export interface ScrollAreaProps
  extends
    Pick<ScrollableAreaProps, 'axis' | 'children' | 'height' | 'width' | 'overscroll' | 'ref'>,
    ScrollbarAppearance {
  label: string
  className?: string
}

export interface ElementScrollbarOptions {
  axis?: 'block' | 'inline' | 'both'
  /** The editor or other inner content element, when distinct from the viewport. */
  content?: HTMLElement
  /** Connect layout notifications from an independently laid-out surface. */
  subscribeLayout?: (onChange: () => void) => () => void
}

export type VirtualListScrollbarHandle = Pick<VirtualListHandle, 'native' | 'scrollToOffset'>
