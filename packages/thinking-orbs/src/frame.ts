import type { Canvas2DColor, Canvas2DMark } from '@octane-xplat/canvas'
import type { OrbFrame } from './engine/types'

function color(white: number, alpha: number, dark: boolean): Canvas2DColor {
  const ink = Math.min(1, Math.max(0, white))
  const gray = Math.round((dark ? 1 - ink : ink) * 255) / 255

  return [gray, gray, gray, alpha]
}

export function frameMarks(frame: OrbFrame, dark: boolean): Canvas2DMark[] {
  const marks: Canvas2DMark[] = []

  for (const { x1, y1, x2, y2, w, white, a } of frame.lines) {
    marks.push({ kind: 'line', x1, y1, x2, y2, width: w, color: color(white, a ?? 1, dark) })
  }

  for (const { x, y, r, white, a } of frame.dots) {
    marks.push({ kind: 'circle', x, y, radius: r, color: color(white, a ?? 1, dark) })
  }

  return marks
}
