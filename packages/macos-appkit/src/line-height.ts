const CSS_LINE_HEIGHT = /^([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)(px|dip|pt)?$/i

/** Resolve an absolute native number or CSS line-height against the host font.
 * AppKit uses zero paragraph bounds for its natural line height. */
export function resolveLineHeight(value: unknown, fontSize?: number): number | undefined {
  let points: number

  if (typeof value === 'number') {
    points = value
  } else if (typeof value === 'string') {
    const match = CSS_LINE_HEIGHT.exec(value.trim())

    if (!match) {
      return undefined
    }

    points = Number(match[1])
    if (!match[2]) {
      points *= fontSize ?? 0
    }
  } else {
    return undefined
  }

  return Number.isFinite(points) && points > 0 ? points : undefined
}
