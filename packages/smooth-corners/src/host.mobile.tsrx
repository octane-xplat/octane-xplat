import './host-surface.css'
import { setSmoothCorners } from '@octane-xplat/nativescript-mason-core'
import type { CornerOptions } from './props'
import { useCornerBinding, type CornerHostRef } from './host-binding.tsrx'
import { createMasonSurfaceOwner } from './mason-surface'

const owner = createMasonSurfaceOwner(setSmoothCorners)

interface MasonHost {
  readonly _view: unknown
  on(event: 'loaded', listener: () => void): void
  off(event: 'loaded', listener: () => void): void
}

function isMasonHost(host: object): host is MasonHost {
  return (
    '_view' in host &&
    'on' in host &&
    typeof host.on === 'function' &&
    'off' in host &&
    typeof host.off === 'function'
  )
}

function bindCorners(host: object, options: CornerOptions) {
  if (!isMasonHost(host)) {
    throw new TypeError('Smooth corners require a native Mason host')
  }

  const apply = () => owner.update(host, options)

  apply()
  host.on('loaded', apply)

  return {
    update(next: CornerOptions) {
      options = next
      apply()
    },
    dispose() {
      host.off('loaded', apply)
      owner.dispose(host)
    },
  }
}

export function useCornerHost(options: CornerOptions | undefined): CornerHostRef {
  return useCornerBinding(options, bindCorners)
}
