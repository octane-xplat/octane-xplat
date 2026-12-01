import { useMemo } from 'octane'
import { useCornerHost } from '../../components/layout/smooth-corners/host.tsrx'
import type { Octane } from 'octane/jsx-runtime'
import type { CornerSurfaceProps } from '../../props'
import { refList } from '../accessibility/ref-list'

export interface CornerSurfaceBinding {
  ref: ((host: object | null) => void) | undefined
  className: string | undefined
  withRef<T extends object>(existing: Octane.Ref<T> | undefined): Octane.Ref<T> | undefined
}

/** Bind the curve to the existing styled host. A scrollable host keeps its overflow mode. */
export function useCornerSurface(
  corners: CornerSurfaceProps['corners'],
  scrollable = false,
): CornerSurfaceBinding {
  const ref = useCornerHost(corners)
  const combined = useMemo(() => new WeakMap<object, unknown>(), [ref])

  return {
    ref,
    className: corners === undefined
      ? undefined
      : scrollable
        ? 'vx-corner-host vx-corner-viewport'
        : 'vx-corner-host',
    withRef<T extends object>(existing: Octane.Ref<T> | undefined) {
      if (!ref || !existing) {
        return existing ?? ref
      }
      const cached = combined.get(existing)
      if (cached) {
        // The cache key is the exact caller ref whose type the chain preserves.
        return cached as Octane.Ref<T>
      }
      const chain = refList(existing, ref)
      combined.set(existing, chain)
      return chain
    },
  }
}
