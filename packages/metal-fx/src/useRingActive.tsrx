import { useAppState } from '@octane-xplat/platform'

export function useRingActive(): boolean {
  return useAppState() === 'active'
}
