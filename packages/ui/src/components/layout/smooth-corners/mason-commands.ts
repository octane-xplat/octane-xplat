import type { CornerOptions } from './props'
import { validateCorners } from './validation.ts'

/** Marshal corner options to the Mason desktop C ABI (TL, TR, BR, BL). */
export function packMasonCorners(options: CornerOptions): number[] {
  validateCorners(options)
  const corners = typeof options === 'number' || 'radius' in options
    ? [options, options, options, options]
    : [options.topLeft, options.topRight, options.bottomRight, options.bottomLeft]
  const curves = ['continuous', 'squircle', 'superellipse', 'clothoid', 'arc']

  return corners.flatMap((value) => {
    const corner = typeof value === 'number' ? { radius: value } : value
    return [
      corner?.radius ?? 0,
      curves.indexOf(corner?.curve ?? 'continuous'),
      corner?.smoothing ?? 0.65,
      corner?.exponent ?? 4,
      corner?.preserveSmoothing === false ? 0 : 1,
    ]
  })
}

interface MasonPathWriter {
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  cubicTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void
  arcTo(cx: number, cy: number, radius: number, start: number, sweep: number): void
  close(): void
}

/** Mason packs absolute, y-down commands into eight-double records. */
export function writeMasonPath(commands: ArrayLike<number>, path: MasonPathWriter): void {
  if (commands.length === 0 || commands.length % 8 !== 0) {
    throw new Error('Invalid Mason corner path')
  }

  for (let index = 0; index < commands.length; index += 8) {
    const op = commands[index]
    const x = commands[index + 1]
    const y = commands[index + 2]
    switch (op) {
      case 0:
        path.moveTo(x, y)
        break
      case 1:
        path.lineTo(x, y)
        break
      case 2:
        path.cubicTo(x, y, commands[index + 3], commands[index + 4], commands[index + 5], commands[index + 6])
        break
      case 3:
        path.arcTo(x, y, commands[index + 3], commands[index + 4], commands[index + 5])
        break
      case 4:
        path.close()
        break
      default:
        throw new Error(`Unknown Mason corner path command: ${op}`)
    }
  }
}
