import type { CanvasProps } from '../props'

export function layoutStyle(
  { width, height, style }: CanvasProps,
  unit: 'dip' | 'px' = 'dip',
): CanvasProps['style'] {
  if (typeof style !== 'string') {
    return { width, height, ...style }
  }

  const declaration = (property: string, value: number | string | undefined) =>
    value === undefined
      ? ''
      : `${property}: ${typeof value === 'number' ? `${value}${unit}` : value};`

  return declaration('width', width) + declaration('height', height) + style
}
