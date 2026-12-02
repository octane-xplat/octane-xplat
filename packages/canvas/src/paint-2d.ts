import type { Canvas2DColor, Canvas2DMark } from './props-2d'

export type CanvasPathContext = Pick<
  CanvasRenderingContext2D,
  | 'arc'
  | 'beginPath'
  | 'clearRect'
  | 'fill'
  | 'fillStyle'
  | 'lineTo'
  | 'lineWidth'
  | 'moveTo'
  | 'setTransform'
  | 'stroke'
  | 'strokeStyle'
>

function ink([r, g, b, a]: Canvas2DColor): string {
  return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`
}

export function paint2D(
  context: CanvasPathContext,
  marks: readonly Canvas2DMark[],
  width: number,
  height: number,
  scaleX: number,
  scaleY: number,
): void {
  context.setTransform(scaleX, 0, 0, scaleY, 0, 0)
  context.clearRect(0, 0, width, height)

  for (const mark of marks) {
    context.beginPath()
    if (mark.kind === 'circle') {
      context.fillStyle = ink(mark.color)
      context.arc(mark.x, mark.y, mark.radius, 0, Math.PI * 2)
      context.fill()
    } else {
      context.strokeStyle = ink(mark.color)
      context.lineWidth = mark.width
      context.moveTo(mark.x1, mark.y1)
      context.lineTo(mark.x2, mark.y2)
      context.stroke()
    }
  }
}
