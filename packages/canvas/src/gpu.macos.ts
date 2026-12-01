import { canvasEngine } from './appkit-engine.macos'

let gpu: object | undefined

export function getGPU(): any {
  gpu ??= canvasEngine().GPU.getInstance()
  return gpu
}
