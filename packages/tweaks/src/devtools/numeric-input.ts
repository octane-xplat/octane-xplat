import type { HStackProps } from '@octane-xplat/ui'

export interface EditorKeyEvent {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  isComposing: boolean
  defaultPrevented: boolean
  preventDefault(): void
}

export interface EditorInputFrameProps extends Pick<HStackProps, 'children' | 'className'> {
  onKeyDown: (event: EditorKeyEvent) => void
}

function decimalPlaces(value: number): number {
  const [mantissa, exponent = '0'] = String(value).split('e')

  return Math.max(0, (mantissa.split('.')[1]?.length ?? 0) - Number(exponent))
}

export function steppedNumber(event: EditorKeyEvent, value: number, step = 1): number | undefined {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') ||
    !Number.isFinite(value)
  ) {
    return
  }

  const base = Number.isFinite(step) && step > 0 ? step : 1
  const multiplier = event.altKey ? (event.shiftKey ? 0.1 : 0.5) : event.shiftKey ? 10 : 1
  const next = value + (event.key === 'ArrowUp' ? 1 : -1) * base * multiplier
  const precision = Math.max(decimalPlaces(value), decimalPlaces(base) + decimalPlaces(multiplier))

  if (Number.isFinite(next)) {
    return precision <= 100 ? Number(next.toFixed(precision)) : next
  }
}
