import { useAppState } from '@octane-xplat/platform/lifecycle.tsrx'

export interface OrbVisibility {
  visible: boolean
  ref?: (element: unknown) => void
}

export function useOrbVisibility(): OrbVisibility {
  return { visible: useAppState() === 'active' }
}
