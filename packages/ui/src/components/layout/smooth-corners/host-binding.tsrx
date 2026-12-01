import { useCallback, useLayoutEffect, useRef } from 'octane'
import type { CornerOptions } from './props'
import { validateCorners } from './validation'

export type CornerHostRef = ((host: object | null) => void) | undefined

interface CornerBinding {
  update(options: CornerOptions): void
  dispose(): void
}

type BindCorners = (host: object, options: CornerOptions) => CornerBinding

/** Keep the same ref when the requested path changes. Removing the prop
 * detaches the binding and restores paint owned by the underlying host. */
export function useCornerBinding(
  options: CornerOptions | undefined,
  bind: BindCorners,
): CornerHostRef {
  if (options !== undefined) {
    validateCorners(options)
  }

  const latest = useRef(options)

  latest.current = options

  const element = useRef<object | null>(null)
  const binding = useRef<CornerBinding | undefined>(undefined)
  const ref = useCallback(
    (host: object | null) => {
      if (element.current !== host) {
        binding.current?.dispose()
        element.current = host
        binding.current =
          host && latest.current !== undefined ? bind(host, latest.current) : undefined
      }
    },
    [bind],
  )

  useLayoutEffect(() => {
    if (options === undefined) {
      binding.current?.dispose()
      binding.current = undefined
    } else if (binding.current) {
      binding.current.update(options)
    } else if (element.current) {
      binding.current = bind(element.current, options)
    }
  }, [bind, options])

  return ref
}
