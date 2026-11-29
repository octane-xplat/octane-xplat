import { nativeAccessibilityState } from '../../internal/accessibility/native-accessibility'

export function switchAccessibilityState(state: {
  checked: boolean
  [key: string]: boolean | undefined
}) {
  // The Android switch-role delegate reads checked from accessibilityState
  // and enabled from the host's isEnabled property.
  return nativeAccessibilityState({ ...state, disabled: undefined })
}
