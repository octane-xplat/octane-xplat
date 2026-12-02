import type { CanvasProps } from './props'

/** Straight sRGB channels and opacity, all in the range 0 to 1. */
export type Canvas2DColor = readonly [red: number, green: number, blue: number, alpha: number]

export type Canvas2DMark =
  | { kind: 'circle'; x: number; y: number; radius: number; color: Canvas2DColor }
  | {
      kind: 'line'
      x1: number
      y1: number
      x2: number
      y2: number
      width: number
      color: Canvas2DColor
    }

export interface Canvas2DSurface {
  /** Replace the transparent frame, compositing marks in the supplied order.
   * Treat the array and its marks as immutable after submission. */
  present(marks: readonly Canvas2DMark[]): void
}

export interface Canvas2DProps extends Pick<CanvasProps, 'id' | 'className' | 'style'> {
  /** Positive, finite logical drawing width. Defaults to the same display width in CSS px or native layout units. */
  width: number
  /** Positive, finite logical drawing height. Defaults to the same display height in CSS px or native layout units. */
  height: number
  /** Receives the drawing surface when ready and null when it detaches. */
  onReady?: (surface: Canvas2DSurface | null) => void
}
