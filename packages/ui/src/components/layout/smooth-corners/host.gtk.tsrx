import { useCallback, useMemo, useRef } from 'octane'
import { hostGlobal } from '../../../internal/platform/host-bridge'
import { useCornerBinding, type CornerHostRef } from './host-binding.tsrx'
import { packMasonCorners } from './mason-commands'
import type { CornerOptions, SmoothBorderConfig } from './props'

export interface GtkCornerDecoration {
  border?: SmoothBorderConfig
  shadow?: { color: string; offsetX: number; offsetY: number; blur: number; spread: number }
}

interface CornerHostBridge {
  setSmoothCorners(host: object, corners: number[] | null, paint?: GtkCornerDecoration): void
}

export function useGtkCornerHost(
  options: CornerOptions | undefined,
  paint?: GtkCornerDecoration,
): CornerHostRef {
  const decoration = useRef(paint)
  decoration.current = paint
  // The explicit decoration shares the primitive's stable ref. A change
  // to its paint must refresh the binding even if the corner options match.
  const config = useMemo(() => {
    if (!paint || options === undefined) {
      return options
    }
    return typeof options === 'number' ? { radius: options } : { ...options }
  }, [options, paint])
  const bind = useCallback((host: object, initial: CornerOptions) => {
    const bridge = hostGlobal<CornerHostBridge>('__octaneGtkHost')
    if (typeof bridge?.setSmoothCorners !== 'function') {
      throw new Error('GTK smooth corners require the Mason GTK renderer')
    }
    const update = (next: CornerOptions) => {
      bridge.setSmoothCorners(host, packMasonCorners(next), decoration.current)
    }
    update(initial)
    return {
      update,
      dispose() {
        bridge.setSmoothCorners(host, null)
      },
    }
  }, [])

  return useCornerBinding(config, bind)
}

export function useCornerHost(options: CornerOptions | undefined): CornerHostRef {
  return useGtkCornerHost(options)
}
