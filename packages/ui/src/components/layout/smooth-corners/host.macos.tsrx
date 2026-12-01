import { hostGlobal } from '../../../internal/platform/host-bridge'
import { createMasonCornerPath, type AppKitCornerPath } from './apply.macos'
import type { CornerOptions } from './props'
import { useCornerBinding, type CornerHostRef } from './host-binding.tsrx'
import { overflowEvents, readOverflowStyle } from './overflow.macos'
import { clipsChildren } from './surface'

type MasonCornerPath = (width: number, height: number, offset?: number) => AppKitCornerPath

interface CornerHostBridge {
  setSmoothCorners(host: object, path: MasonCornerPath | null, clip: boolean): void
}

function bindCorners(host: object, options: CornerOptions) {
  const bridge = hostGlobal<Partial<CornerHostBridge>>('__xplatAppKit')
  if (typeof bridge?.setSmoothCorners !== 'function') {
    throw new Error('Smooth corners require the AppKit box paint bridge')
  }

  const setSmoothCorners = bridge.setSmoothCorners.bind(bridge)
  const style = readOverflowStyle(host)
  let geometry: { width: number; height: number; path: AppKitCornerPath } | undefined

  const path: MasonCornerPath = (width, height, offset = 0) => {
    if (offset !== 0) {
      return createMasonCornerPath(width, height, options, offset)
    }
    if (geometry?.width !== width || geometry.height !== height) {
      geometry = { width, height, path: createMasonCornerPath(width, height, options) }
    }
    return geometry.path
  }

  const apply = () => {
    const clip = clipsChildren(style?.overflowX ?? style?.overflow, style?.overflowY ?? style?.overflow)
    setSmoothCorners(host, path, clip)
  }

  apply()
  for (const event of overflowEvents) {
    style?.on(event, apply)
  }

  return {
    update(next: CornerOptions) {
      if (options !== next) {
        options = next
        geometry = undefined
        apply()
      }
    },
    dispose() {
      for (const event of overflowEvents) {
        style?.off(event, apply)
      }
      setSmoothCorners(host, null, false)
    },
  }
}

export function useCornerHost(options: CornerOptions | undefined): CornerHostRef {
  return useCornerBinding(options, bindCorners)
}
