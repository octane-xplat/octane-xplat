import './host-surface.css'
import './host-clip.web.css'
import { smoothPathD } from './path'
import { observeCornerBox } from './measure.web'
import type { CornerOptions } from './props'
import { useCornerBinding, type CornerHostRef } from './host-binding.tsrx'

function bindCorners(host: object, options: CornerOptions) {
  if (!(host instanceof HTMLElement)) {
    throw new TypeError('Smooth corners require an HTML host')
  }

  const property = '--vx-corner-host-path'
  const { style } = host

  let measured: { width: number; height: number; options: CornerOptions } | undefined

  const read = () => {
    // The local border box excludes transforms, which also move the clip.
    const { offsetWidth: width, offsetHeight: height } = host

    if (width <= 0 || height <= 0 ||
        (measured?.width === width && measured.height === height && measured.options === options)) {
      return
    }
    measured = { width, height, options }
    const path = `path("${smoothPathD(width, height, options)}")`
    return () => style.setProperty(property, path)
  }

  const stop = observeCornerBox(host, read)
  read()?.()

  return {
    update(next: CornerOptions) {
      options = next
      read()?.()
    },
    dispose() {
      stop?.()
      style.removeProperty(property)
    },
  }
}

export function useCornerHost(options: CornerOptions | undefined): CornerHostRef {
  return useCornerBinding(options, bindCorners)
}
