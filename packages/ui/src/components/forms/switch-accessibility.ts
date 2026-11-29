import { nativeAccessibilityState } from '../../internal/accessibility/native-accessibility'

export function switchAccessibilityState(state: {
  checked: boolean
  [key: string]: boolean | undefined
}) {
  return nativeAccessibilityState(state)
}
