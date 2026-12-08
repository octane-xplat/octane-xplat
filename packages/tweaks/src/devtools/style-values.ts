import { steppedNumber, type EditorKeyEvent } from './numeric-input.ts'

const DIMENSION =
  /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)(px|rem|em|%|vh|vw|svh|svw|dvh|dvw|ch|lh|deg|ms|s)?$/i
const NON_NEGATIVE =
  /^(?:p(?:[xytrbl])?$|padding|gap|columnGap|rowGap|(?:min|max)?(?:width|height)$|border.*(?:Width|Radius)$|fontSize$|fontWeight$|outlineWidth$|blur$)/i

export function stepStyleValue(property: string, value: string, event: EditorKeyEvent) {
  const match = DIMENSION.exec(value.trim())
  if (!match) {
    return
  }
  const [, number, unit = ''] = match
  const alt = event.altKey
  const shift = event.shiftKey
  let step: number | undefined
  if (property === 'opacity' || property === 'lineHeight') {
    step = alt ? (shift ? 0.0001 : 0.001) : shift ? 0.1 : 0.01
  } else if (property === 'fontWeight') {
    step = shift && !alt ? 100 : 10
  } else if (property === 'gradientAngle') {
    step = alt ? (shift ? 1 : 5) : shift ? 90 : 15
  }

  const next = steppedNumber(
    step
      ? {
          key: event.key,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          defaultPrevented: event.defaultPrevented,
          isComposing: event.isComposing,
          altKey: false,
          shiftKey: false,
          preventDefault: () => event.preventDefault(),
        }
      : event,
    Number(number),
    step,
  )
  if (next === undefined) {
    return
  }
  const bounded =
    property === 'opacity'
      ? Math.max(0, Math.min(1, next))
      : property === 'gradientStopPosition' || property === 'colorOpacity'
        ? Math.max(0, Math.min(100, next))
        : property === 'gradientAngle'
          ? ((next % 360) + 360) % 360
          : NON_NEGATIVE.test(property)
            ? Math.max(0, next)
            : next
  return `${bounded}${unit}`
}

export function splitStyleValue(value: string, separator: 'space' | 'comma'): string[] | undefined {
  const parts: string[] = []
  let start = 0
  let depth = 0
  let quote = ''
  let escaped = false
  for (let index = 0; index < value.length; index++) {
    const character = value[index]
    if (escaped) {
      escaped = false
      continue
    }
    if (character === '\\') {
      escaped = true
      continue
    }
    if (quote) {
      if (character === quote) {
        quote = ''
      }
      continue
    }
    if (character === '"' || character === "'") {
      quote = character
      continue
    }
    if (character === '(') {
      depth++
    }
    if (character === ')' && --depth < 0) {
      return
    }
    if (!depth && (separator === 'comma' ? character === ',' : /\s/.test(character))) {
      const part = value.slice(start, index).trim()
      if (part || separator === 'comma') {
        parts.push(part)
      }
      start = index + 1
    }
  }
  if (depth || quote || escaped) {
    return
  }
  const tail = value.slice(start).trim()
  if (tail || separator === 'comma') {
    parts.push(tail)
  }
  return parts
}

const BOX = /^(?:p|m|padding|margin|inset|borderWidth|borderStyle|borderRadius)$/
const BORDER = /^(?:border(?:Top|Right|Bottom|Left)?|outline)$/
const BORDER_STYLE = /^(?:none|hidden|solid|dashed|dotted|double|groove|ridge|inset|outset|auto)$/
const COLOR = /(?:^color$|Color$|^bg$|^background$)/
const WIDTH = /^(?:thin|medium|thick|[+-]?(?:\d|\.)|(?:calc|min|max|clamp)\()/i

export function isColorProperty(property: string) {
  return COLOR.test(property)
}

export function styleShorthand(property: string, value: string) {
  const bits = splitStyleValue(value, 'space')
  if (
    !bits?.length ||
    bits.some((bit) => bit === '/') ||
    /^(?:initial|inherit|unset|revert(?:-layer)?)$/.test(value.trim())
  ) {
    return
  }
  if (BOX.test(property) && bits.length <= 4) {
    const [a, b = a, c = a, d = b] = bits
    const labels =
      property === 'borderRadius'
        ? ['Top left', 'Top right', 'Bottom right', 'Bottom left']
        : ['Top', 'Right', 'Bottom', 'Left']
    return {
      parts: [a, b, c, d].map((part, index) => ({ label: labels[index], value: part, property })),
      box: true,
    }
  }
  if (!BORDER.test(property) || bits.length > 3) {
    return
  }
  const width = bits.find((bit) => WIDTH.test(bit))
  const style = bits.find((bit) => BORDER_STYLE.test(bit))
  const color = bits.filter((bit) => bit !== width && bit !== style)
  if (color.length > 1) {
    return
  }
  return {
    parts: [
      { label: 'Width', property: 'borderWidth', value: width ?? '' },
      { label: 'Style', property: 'borderStyle', value: style ?? '' },
      { label: 'Color', property: 'color', value: color[0] ?? '' },
    ],
    box: false,
  }
}

export function joinBox(values: string[]) {
  const [a, b, c, d] = values
  return (a === c && b === d ? (a === b ? [a] : [a, b]) : b === d ? [a, b, c] : values).join(' ')
}

export interface ShadowLayer {
  inset: boolean
  x: string
  y: string
  blur: string
  spread: string
  color: string
}

export const defaultShadow: ShadowLayer = {
  inset: false,
  x: '0px',
  y: '2px',
  blur: '8px',
  spread: '0px',
  color: '#00000040',
}

export function parseShadows(value: string): ShadowLayer[] | undefined {
  if (!value.trim() || value.trim() === 'none') {
    return []
  }
  const layers = splitStyleValue(value, 'comma')
  if (!layers) {
    return
  }
  const shadows: ShadowLayer[] = []
  for (const layer of layers) {
    const bits = splitStyleValue(layer, 'space')
    if (!bits) {
      return
    }
    const lengths = bits.filter((bit) => WIDTH.test(bit))
    const colors = bits.filter((bit) => !WIDTH.test(bit) && bit !== 'inset')
    if (lengths.length < 2 || lengths.length > 4 || colors.length > 1) {
      return
    }
    const [x, y, blur = '0px', spread = '0px'] = lengths
    shadows.push({
      inset: bits.includes('inset'),
      x,
      y,
      blur,
      spread,
      color: colors[0] ?? 'currentColor',
    })
  }
  return shadows
}

export function serializeShadows(layers: ShadowLayer[]) {
  return (
    layers
      .map(({ inset, x, y, blur, spread, color }) =>
        [inset ? 'inset' : '', x, y, blur, spread, color].filter(Boolean).join(' '),
      )
      .join(', ') || 'none'
  )
}

export const defaultGradient = {
  angle: '90deg',
  from: { color: '#111827', position: '0%' },
  to: { color: '#3b82f6', position: '100%' },
}
export type Gradient = typeof defaultGradient

export function parseGradient(value: string): Gradient | undefined {
  const match = /^linear-gradient\((.*)\)$/is.exec(value.trim())
  if (!match) {
    return
  }
  const parts = splitStyleValue(match[1], 'comma')
  if (!parts || parts.length !== 3 || !/^[-+\d.]+deg$/.test(parts[0])) {
    return
  }
  const [, first, last] = parts
  const stop = (part: string) => {
    const bits = splitStyleValue(part, 'space')
    if (bits?.length === 2 && DIMENSION.test(bits[1])) {
      return { color: bits[0], position: bits[1] }
    }
  }
  const from = stop(first)
  const to = stop(last)
  if (from && to) {
    return { angle: parts[0], from, to }
  }
}

export function serializeGradient({ angle, from, to }: Gradient) {
  return `linear-gradient(${angle}, ${from.color} ${from.position}, ${to.color} ${to.position})`
}

export function parseColor(value: string): { hex: string; alpha: number } | undefined {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim())
  if (hex) {
    const chars = hex[1].length < 5 ? [...hex[1]].map((digit) => digit + digit).join('') : hex[1]
    return {
      hex: '#' + chars.slice(0, 6),
      alpha: chars.length === 8 ? parseInt(chars.slice(6), 16) / 255 : 1,
    }
  }
  if (value.trim() === 'transparent') {
    return { hex: '#000000', alpha: 0 }
  }
  const rgb =
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d*\.?\d+%?))?\s*\)$/i.exec(
      value.trim(),
    )
  if (rgb) {
    const chars = rgb
      .slice(1, 4)
      .map((v) =>
        Math.min(255, Math.round(Number(v)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
    const alpha = rgb[4]?.endsWith('%') ? Number(rgb[4].slice(0, -1)) / 100 : Number(rgb[4] ?? 1)
    return { hex: '#' + chars, alpha: Math.max(0, Math.min(1, alpha)) }
  }
}

export function colorWithAlpha(hex: string, alpha: number) {
  return alpha === 1
    ? hex
    : hex +
        Math.round(alpha * 255)
          .toString(16)
          .padStart(2, '0')
}

export function serializeEditedColor(original: string, hex: string, alpha: number): string {
  if (!/^rgba?\(/i.test(original.trim())) {
    return colorWithAlpha(hex, alpha)
  }
  const rgb = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16)).join(' ')
  return `rgb(${rgb}${alpha === 1 ? '' : ` / ${Number(alpha.toFixed(3))}`})`
}
