/** @jsxImportSource @octane-xplat/jsx/dom */
import { derived$ } from 'octane/signals'
import { useSignal$ } from 'octane/signals/client'
import { useCallback, useEffect, useRef, useState } from 'octane'
import type { MeasureBounds, MeasureResult, UseMeasureOptions } from '../../props'

function readBounds(element: Element): MeasureBounds {
  const rect = element.getBoundingClientRect()

  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

/** Binds to a web element and observes app-surface (viewport-relative) px
 *  bounds by default — the shared `MeasureBounds` coordinate space. */
export function useMeasure$(options: UseMeasureOptions = {}): MeasureResult {
  const [element, setElement] = useState<Element | null>(null)
  const attached = useRef<Element | null>(null)
  const bounds$ = useSignal$<MeasureBounds | null>(null)
  const observe = options.observe ?? true
  const ref = useCallback((next: unknown) => {
    const node = next instanceof Element ? next : null

    attached.current = node
    setElement((current) => (current === node ? current : node))
  }, [])

  useEffect(() => {
    if (!element) {
      bounds$.set(null)
      return
    }

    let active = true
    const update = () => {
      // A browser event can arrive after ref detachment and before effect cleanup.
      if (!active || attached.current !== element) {
        return
      }

      // A detached element has no layout; a connected element's rect is
      // always current — a real zero size publishes 0×0.
      const next = element.isConnected === false ? null : readBounds(element)

      bounds$.set((previous) =>
        previous &&
        next &&
        previous.x === next.x &&
        previous.y === next.y &&
        previous.width === next.width &&
        previous.height === next.height
          ? previous
          : next,
      )
    }

    update()
    if (!observe) {
      return
    }

    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)

    resizeObserver?.observe(element)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      active = false
      resizeObserver?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [element, observe])

  return { ref, bounds$: derived$(() => bounds$.get()) }
}
