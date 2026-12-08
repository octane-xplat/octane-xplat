import type {
  ElementScrollbarOptions,
  ScrollbarAxis,
  ScrollbarAxisMetrics,
  ScrollbarMetrics,
  ScrollbarTarget,
  VirtualListScrollbarHandle,
} from './props.ts'
import { clamp } from './geometry.ts'

export function isRtl(viewport: HTMLElement): boolean {
  return viewport.ownerDocument.defaultView?.getComputedStyle(viewport).direction === 'rtl'
}

function readAxis(viewport: HTMLElement, axis: ScrollbarAxis): ScrollbarAxisMetrics {
  const block = axis === 'block'
  const viewportExtent = block ? viewport.clientHeight : viewport.clientWidth
  const contentExtent = block ? viewport.scrollHeight : viewport.scrollWidth
  const offset = block ? viewport.scrollTop : viewport.scrollLeft * (isRtl(viewport) ? -1 : 1)
  return {
    offset: clamp(offset, Math.max(0, contentExtent - viewportExtent)),
    viewportExtent,
    contentExtent,
  }
}

/** Attach to the element that really scrolls. Offsets run from the logical start. */
export function createElementScrollbarTarget(
  viewport: HTMLElement,
  options: ElementScrollbarOptions = {},
): ScrollbarTarget {
  const axis = options.axis ?? 'both'
  return {
    viewport,
    content: options.content ?? viewport,
    getMetrics(): ScrollbarMetrics {
      return {
        block: axis === 'inline' ? null : readAxis(viewport, 'block'),
        inline: axis === 'block' ? null : readAxis(viewport, 'inline'),
      }
    },
    subscribe(onChange) {
      const host = viewport.ownerDocument.defaultView
      if (!host) {
        return () => {}
      }

      const resize = new host.ResizeObserver(onChange)
      resize.observe(viewport)

      // The list's spacer, header and footer are direct children; the spacer's
      // height represents the whole list, even when most rows are unmounted.
      function observeContent() {
        resize.disconnect()
        resize.observe(viewport)
        if (options.content) {
          resize.observe(options.content)
        } else {
          for (const child of viewport.children) {
            resize.observe(child)
          }
        }
      }

      observeContent()
      const mutations = new host.MutationObserver((records) => {
        if (!options.content && records.some((record) => record.target === viewport)) {
          observeContent()
        }
        onChange()
      })
      mutations.observe(options.content ?? viewport, {
        childList: true,
        subtree: true,
        characterData: true,
      })
      viewport.addEventListener('scroll', onChange, { passive: true })
      const unsubscribe = options.subscribeLayout?.(onChange)
      return () => {
        viewport.removeEventListener('scroll', onChange)
        resize.disconnect()
        mutations.disconnect()
        unsubscribe?.()
      }
    },
    scrollToOffset(axis, offset) {
      if (!Number.isFinite(offset)) {
        return
      }
      const position = readAxis(viewport, axis)
      const next = clamp(offset, Math.max(0, position.contentExtent - position.viewportExtent))
      viewport.scrollTo(
        axis === 'block'
          ? { top: next, behavior: 'instant' }
          : { left: isRtl(viewport) ? -next : next, behavior: 'instant' },
      )
    },
  }
}

/** Reuse the list's scroll command so the destination window mounts immediately. */
export function createVirtualListScrollbarTarget(
  list: VirtualListScrollbarHandle | null,
): ScrollbarTarget | null {
  const viewport = list?.native
  if (!list || !(viewport instanceof HTMLElement)) {
    return null
  }

  const target = createElementScrollbarTarget(viewport, { axis: 'block' })
  return {
    ...target,
    scrollToOffset(axis, offset) {
      if (axis === 'block' && Number.isFinite(offset)) {
        const block = readAxis(viewport, 'block')
        list.scrollToOffset(clamp(offset, block.contentExtent - block.viewportExtent), {
          animated: false,
        })
      }
    },
  }
}
