import type { CornerOptions } from './props'
import type { CornerHostRef } from './host-binding.tsrx'

/** Unsupported renderer. Primitives can always be used without corners. */
export function useCornerHost(options: CornerOptions | undefined): CornerHostRef {
  if (options !== undefined) {
    throw new Error('The corners prop is unavailable on this renderer')
  }

  return undefined
}
