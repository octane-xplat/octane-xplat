/** @jsxImportSource @octane-xplat/jsx */
import { NativeCanvas } from './native/NativeCanvas.tsrx'
import { getGPU } from './native/napi-gpu'
import type { CanvasReady, CanvasProps } from './props'
import { layoutStyle } from './native/layout-style'

export function Canvas(props: CanvasProps): unknown @{
  const ready = ({ canvas }: CanvasReady) => {
    // The NAPI canvas reads navigator.gpu when a caller requests WebGPU,
    // including when onReady defers context acquisition to the caller.
    getGPU()
    props.onReady?.({ canvas, context: props.context ? canvas.getContext(props.context) : null })
  }

  <NativeCanvas {...props} context={undefined} style={layoutStyle(props)} onReady={ready} />
}
