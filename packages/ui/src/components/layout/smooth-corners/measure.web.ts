// Read all invalidated boxes before any renderer changes can invalidate layout again.
type ReadMeasurement = () => (() => void) | undefined

interface Measurement {
  read: ReadMeasurement
  active: boolean
}

interface StyleRoot {
  observer: MutationObserver
  targets: Map<Element, Set<Measurement>>
  retired: number
  invalidate(records: MutationRecord[]): void
}

function createCornerMeasurements(view: Window & typeof globalThis) {
  const hosts = new Map<Element, Set<Measurement>>()
  const styled = new Set<Measurement>()
  const roots = new Map<Node, StyleRoot>()
  const pending = new Set<Measurement>()
  let frame: number | undefined

  function schedule(measurements: Set<Measurement> | undefined) {
    if (!measurements?.size) {
      return
    }
    for (const measurement of measurements) {
      pending.add(measurement)
    }
    frame ??= view.requestAnimationFrame(flush)
  }

  function flush() {
    frame = undefined
    const batch = [...pending]
    pending.clear()

    const writes = batch.map((measurement) => measurement.active ? measurement.read() : undefined)

    writes.forEach((write, index) => {
      if (batch[index].active) {
        write?.()
      }
    })
  }

  const resize = typeof view.ResizeObserver === 'function'
    ? new view.ResizeObserver((entries) => {
      for (const entry of entries) {
        schedule(hosts.get(entry.target))
      }
    })
    : undefined

  const onViewportResize = () => schedule(styled)

  const attributeOptions = { attributes: true, attributeFilter: ['class', 'style'] }

  function connectStyles(element: Element, measurement: Measurement) {
    const node = element.getRootNode()
    let root = roots.get(node)
    if (!root) {
      const targets = new Map<Element, Set<Measurement>>()
      const invalidate = (records: MutationRecord[]) => {
        for (const { target } of records) {
          if (target instanceof view.Element) {
            schedule(targets.get(target))
          }
        }
      }
      const observer = new view.MutationObserver(invalidate)
      root = { observer, targets, retired: 0, invalidate }
      roots.set(node, root)
    }
    const { observer, targets } = root
    const ancestors: Element[] = []
    for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
      ancestors.push(ancestor)
      let listeners = targets.get(ancestor)
      if (!listeners) {
        listeners = new Set()
        targets.set(ancestor, listeners)
        observer.observe(ancestor, attributeOptions)
      }
      listeners.add(measurement)
    }
    if (!styled.size) {
      view.addEventListener('resize', onViewportResize)
    }
    styled.add(measurement)

    return () => {
      for (const ancestor of ancestors) {
        const listeners = targets.get(ancestor)
        listeners?.delete(measurement)
        if (listeners?.size === 0) {
          targets.delete(ancestor)
          root.retired++
        }
      }
      if (!targets.size) {
        observer.disconnect()
        roots.delete(node)
      } else if (root.retired >= targets.size) {
        // MutationObserver can only disconnect all targets. Rebuild after
        // enough churn and keep records already queued for surviving targets.
        root.invalidate(observer.takeRecords())
        observer.disconnect()
        for (const ancestor of targets.keys()) {
          observer.observe(ancestor, attributeOptions)
        }
        root.retired = 0
      }
      styled.delete(measurement)
      if (!styled.size) {
        view.removeEventListener('resize', onViewportResize)
      }
    }
  }

  function watch(element: HTMLElement, read: ReadMeasurement, observeStyles: boolean) {
    const measurement = { read, active: true }
    let measurements = hosts.get(element)
    if (!measurements) {
      measurements = new Set()
      hosts.set(element, measurements)
      resize?.observe(element, { box: 'border-box' })
    }
    measurements.add(measurement)
    const disconnectStyles = observeStyles ? connectStyles(element, measurement) : undefined

    return () => {
      if (!measurement.active) {
        return
      }
      measurement.active = false
      pending.delete(measurement)
      measurements.delete(measurement)
      if (!measurements.size) {
        hosts.delete(element)
        resize?.unobserve(element)
      }
      disconnectStyles?.()
      if (!pending.size && frame !== undefined) {
        view.cancelAnimationFrame(frame)
        frame = undefined
      }
    }
  }

  return { watch }
}

type CornerMeasurements = ReturnType<typeof createCornerMeasurements>
const byWindow = new WeakMap<Window, CornerMeasurements>()

/** Share box invalidation among shaped surfaces, with no listeners for scroll. */
export function observeCornerBox(
  element: HTMLElement,
  read: ReadMeasurement,
  observeStyles = false,
): (() => void) | undefined {
  const view = element.ownerDocument.defaultView
  if (!view) {
    return
  }
  let measurements = byWindow.get(view)
  if (!measurements) {
    measurements = createCornerMeasurements(view)
    byWindow.set(view, measurements)
  }
  return measurements.watch(element, read, observeStyles)
}
