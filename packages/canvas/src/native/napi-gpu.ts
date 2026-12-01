import { GPU } from '@nativescript/canvas'

type NativeNavigator = { gpu?: GPU }
const host = globalThis as typeof globalThis & { navigator?: NativeNavigator }
let gpu: GPU | undefined

/** The desktop NativeScript Canvas add-on reads its GPU singleton from navigator.gpu. */
export function getGPU(): any {
  const navigator = host.navigator
  if (navigator?.gpu instanceof GPU) {
    return navigator.gpu
  }

  gpu ??= new GPU()
  if (navigator) {
    Object.defineProperty(navigator, 'gpu', { value: gpu, configurable: true })
  } else {
    Object.defineProperty(host, 'navigator', { value: { gpu }, configurable: true })
  }
  return gpu
}
