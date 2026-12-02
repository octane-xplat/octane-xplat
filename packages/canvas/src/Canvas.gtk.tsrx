/** @jsxImportSource @octane-xplat/jsx */
import { Canvas as NSCanvas } from '@nativescript/canvas'
import { registerElement } from '@octane-xplat/nativescript-octane'
import { layoutStyle } from './native/layout-style'
import { getGPU } from './native/napi-gpu'
import type { CanvasProps } from './props'

registerElement('nscanvas', NSCanvas)

export function Canvas(props: CanvasProps): unknown @{
  const ready = ({ object: canvas }: { object: object }) => {
    if (!(canvas instanceof NSCanvas)) {
      throw new TypeError('Expected a loaded GTK Canvas')
    }
    getGPU()
    props.onReady?.({ canvas, context: props.context ? canvas.getContext(props.context) : null })
  }

  <nscanvas
    id={props.id}
    accessible={props.decorative ? false : undefined}
    {...(props.decorative && { isUserInteractionEnabled: false })}
    className={props.className}
    style={layoutStyle(props, 'px')}
    width={props.width}
    height={props.height}
    onLoaded={ready}
  />
}
