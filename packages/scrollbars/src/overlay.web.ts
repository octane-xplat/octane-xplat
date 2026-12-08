import { clamp, thumbGeometry } from './geometry.ts'
import type { ScrollbarAppearance, ScrollbarAxis, ScrollbarTarget } from './props.ts'
import { isRtl } from './target.web.ts'

const attached = new WeakSet<HTMLElement>()
let nextId = 0

function railLength(size: number, adjacent: boolean) {
  return Math.max(0, size - (adjacent ? 16 : 0))
}

export function attachScrollbars(
  target: ScrollbarTarget,
  label: string,
  appearance: ScrollbarAppearance,
): () => void {
  const { viewport, content } = target
  const document = viewport.ownerDocument
  const host = document.defaultView
  if (!host || attached.has(viewport) || !viewport.contains(content)) {
    return () => {}
  }

  const forcedColors = host.matchMedia('(forced-colors: active)')
  const abort = new host.AbortController()
  const { signal } = abort
  const anchor = document.createElement('div')
  anchor.className = 'xplat-scrollbar-anchor'

  // Keep the controls inside the real scroller so native wheel input bubbles
  // through its usual path, including scroll chaining at its edges.
  attached.add(viewport)
  content.prepend(anchor)
  const id = viewport.id || `xplat-scrollbar-viewport-${++nextId}`
  const ownedId = !viewport.id
  if (ownedId) viewport.id = id
  const ownedTabIndex = !viewport.hasAttribute('tabindex')
  if (ownedTabIndex) viewport.tabIndex = 0

  const rails = (['block', 'inline'] as const).map((axis) => {
    const track = document.createElement('div')
    const thumb = document.createElement('div')
    track.className = ['xplat-scrollbar-track', appearance.trackClassName].filter(Boolean).join(' ')
    thumb.className = ['xplat-scrollbar-thumb', appearance.thumbClassName].filter(Boolean).join(' ')
    track.dataset.axis = axis
    track.hidden = true
    track.tabIndex = 0
    track.setAttribute('role', 'scrollbar')
    track.setAttribute('aria-label', label)
    track.setAttribute('aria-orientation', axis === 'block' ? 'vertical' : 'horizontal')
    track.setAttribute('aria-controls', id)
    track.setAttribute('aria-valuemin', '0')
    track.append(thumb)
    anchor.append(track)
    return { axis, track, thumb }
  })

  let metrics = target.getMetrics()
  let hover = false
  let idle = true
  let timer: number | undefined
  let drag: { axis: ScrollbarAxis; pointer: number; grab: number } | undefined

  function show() {
    const visible =
      appearance.visibility === 'always' ||
      !idle ||
      hover ||
      !!drag ||
      viewport.contains(document.activeElement)
    for (const { track } of rails) {
      track.toggleAttribute('data-visible', visible)
    }
  }

  function wake() {
    idle = false
    host?.clearTimeout(timer)
    timer = host?.setTimeout(() => {
      idle = true
      show()
    }, 800)
    show()
  }

  function sync() {
    const next = target.getMetrics()
    if (
      next.block?.offset !== metrics.block?.offset ||
      next.inline?.offset !== metrics.inline?.offset
    ) {
      wake()
    }
    metrics = next
    const width = viewport.clientWidth
    const height = viewport.clientHeight
    // CSS scrollbar-width suppresses both native axes. Keep system chrome
    // if this target cannot supply a control for every overflowing axis.
    const canReplace =
      !forcedColors.matches &&
      width > 0 &&
      height > 0 &&
      (metrics.block !== null ||
        viewport.scrollHeight <= height ||
        ['hidden', 'clip'].includes(host?.getComputedStyle(viewport).overflowY ?? '')) &&
      (metrics.inline !== null ||
        viewport.scrollWidth <= width ||
        ['hidden', 'clip'].includes(host?.getComputedStyle(viewport).overflowX ?? ''))
    const block =
      canReplace && !!metrics.block && metrics.block.contentExtent > metrics.block.viewportExtent
    const inline =
      canReplace && !!metrics.inline && metrics.inline.contentExtent > metrics.inline.viewportExtent
    viewport.toggleAttribute('data-xplat-scrollbars-active', block || inline)
    anchor.style.inlineSize = `${width}px`
    anchor.style.setProperty('--xplat-viewport-height', `${height}px`)
    anchor.style.setProperty('--xplat-block-track', `${railLength(height, inline)}px`)
    anchor.style.setProperty('--xplat-inline-track', `${railLength(width, block)}px`)
    const rtl = isRtl(viewport)
    for (const { axis, track, thumb } of rails) {
      const vertical = axis === 'block'
      const available = vertical ? block : inline
      if (!available) {
        if (drag?.axis === axis) {
          if (track.hasPointerCapture(drag.pointer)) track.releasePointerCapture(drag.pointer)
          drag = undefined
        }
        if (document.activeElement === track) viewport.focus({ preventScroll: true })
      }
      track.hidden = !available
      const axisMetrics = metrics[axis]
      if (!available || !axisMetrics) continue

      const { length, position, maximum } = thumbGeometry(
        axisMetrics,
        vertical ? railLength(height, inline) : railLength(width, block),
      )
      track.setAttribute('aria-valuemax', String(maximum))
      track.setAttribute('aria-valuenow', String(axisMetrics.offset))
      if (vertical) {
        thumb.style.blockSize = `${length}px`
        thumb.style.transform = `translateY(${position}px)`
      } else {
        thumb.style.inlineSize = `${length}px`
        thumb.style.transform = `translateX(${rtl ? -position : position}px)`
      }
    }
    show()
  }

  for (const { axis, track } of rails) {
    const block = axis === 'block'
    function coordinate(event: PointerEvent) {
      const bounds = track.getBoundingClientRect()
      if (block) return event.clientY - bounds.top
      return isRtl(viewport) ? bounds.right - event.clientX : event.clientX - bounds.left
    }

    track.addEventListener(
      'pointerdown',
      (event) => {
        const position = target.getMetrics()[axis]
        if (!position || drag || event.button !== 0) return
        const {
          length,
          position: start,
          maximum,
        } = thumbGeometry(position, block ? track.clientHeight : track.clientWidth)
        const at = coordinate(event)
        track.focus({ preventScroll: true })
        event.preventDefault()
        if (at >= start && at <= start + length) {
          drag = { axis, pointer: event.pointerId, grab: at - start }
          track.setPointerCapture(event.pointerId)
        } else {
          target.scrollToOffset(
            axis,
            clamp(position.offset + (at < start ? -1 : 1) * position.viewportExtent, maximum),
          )
        }
        wake()
      },
      { signal },
    )

    track.addEventListener(
      'pointermove',
      (event) => {
        if (drag?.axis !== axis || drag.pointer !== event.pointerId) return
        const position = target.getMetrics()[axis]
        if (!position) return
        const { travel, maximum } = thumbGeometry(
          position,
          block ? track.clientHeight : track.clientWidth,
        )
        if (travel > 0) {
          target.scrollToOffset(
            axis,
            (clamp(coordinate(event) - drag.grab, travel) / travel) * maximum,
          )
        }
      },
      { signal },
    )
    track.addEventListener(
      'lostpointercapture',
      (event) => {
        if (drag?.pointer !== event.pointerId) return
        drag = undefined
        wake()
      },
      { signal },
    )

    track.addEventListener(
      'keydown',
      (event) => {
        const position = target.getMetrics()[axis]
        if (!position || event.altKey || event.metaKey || event.ctrlKey) return
        const max = position.contentExtent - position.viewportExtent
        const rtl = !block && isRtl(viewport)
        let next: number
        switch (event.key) {
          case 'Home':
            next = 0
            break
          case 'End':
            next = max
            break
          case 'PageUp':
            next = position.offset - position.viewportExtent
            break
          case 'PageDown':
            next = position.offset + position.viewportExtent
            break
          default:
            if (event.key === (block ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft')) {
              next = position.offset - 40
            } else if (event.key === (block ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight')) {
              next = position.offset + 40
            } else return
        }
        event.preventDefault()
        event.stopPropagation()
        target.scrollToOffset(axis, clamp(next, max))
        wake()
      },
      { signal },
    )
  }

  viewport.addEventListener(
    'pointerenter',
    (event) => {
      if (event.pointerType === 'touch') return
      hover = true
      show()
    },
    { signal },
  )
  viewport.addEventListener(
    'pointerleave',
    () => {
      if (!hover) return
      hover = false
      wake()
    },
    { signal },
  )
  viewport.addEventListener('focusin', show, { signal })
  viewport.addEventListener('focusout', wake, { signal })
  forcedColors.addEventListener('change', sync, { signal })
  const unsubscribe = target.subscribe(sync)
  sync()
  return () => {
    abort.abort()
    host.clearTimeout(timer)
    unsubscribe()
    if (rails.some(({ track }) => track === document.activeElement)) {
      viewport.focus({ preventScroll: true })
    }
    anchor.remove()
    viewport.removeAttribute('data-xplat-scrollbars-active')
    if (ownedId && viewport.id === id) viewport.removeAttribute('id')
    if (ownedTabIndex && viewport.tabIndex === 0) viewport.removeAttribute('tabindex')
    attached.delete(viewport)
  }
}
