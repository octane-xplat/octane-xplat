import './host-surface.css'
import './host-clip.web.css'
import { smoothPathD } from './path'
import type { CornerOptions } from './props'
import { useCornerBinding, type CornerHostRef } from './host-binding.tsrx'

function bindCorners(host: object, options: CornerOptions) {
  if (!(host instanceof HTMLElement)) {
    throw new TypeError('Smooth corners require an HTML host')
  }

  const property = '--vx-corner-host-path'
  const { style } = host

  const apply = () => {
    // The local border box excludes transforms, which also move the clip.
    const { offsetWidth: width, offsetHeight: height } = host

    if (width > 0 && height > 0) {
      style.setProperty(property, `path("${smoothPathD(width, height, options)}")`)
    }
  }

  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : undefined

  resize?.observe(host, { box: 'border-box' })
  apply()

  return {
    update(next: CornerOptions) {
      options = next
      apply()
    },
    dispose() {
      resize?.disconnect()
      style.removeProperty(property)
    },
  }
}

export function useCornerHost(options: CornerOptions | undefined): CornerHostRef {
  return useCornerBinding(options, bindCorners)
}
