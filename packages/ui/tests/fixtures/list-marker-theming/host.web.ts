import type { ProbeContext } from '../../../../../tools/probe/context'

const selectors = {
  disc: '.vx-listmarker-dot',
  circle: '.vx-listmarker-circle',
  decimal: '.vx-listmarker--num',
}

export function setAppearance(ctx: ProbeContext, mode: 'light' | 'dark') {
  const root: HTMLElement = ctx.find('marker-palette')
  root.style.colorScheme = mode
}

function rgba(value: string) {
  const [red, green, blue, alpha = 1] = value.match(/[\d.]+/g)!.map(Number)
  return [red, green, blue, Math.round(alpha * 255)]
}

export function defaultColor(ctx: ProbeContext, _mode: 'light' | 'dark') {
  const root: HTMLElement = ctx.find('marker-palette')
  const reference = document.createElement('span')
  reference.style.color = 'CanvasText'
  root.append(reference)
  const color = rgba(getComputedStyle(reference).color)
  reference.remove()
  return color
}

export function readMarker(ctx: ProbeContext, id: string, style: 'disc' | 'circle' | 'decimal') {
  const root: HTMLElement = ctx.find(id)
  const marker = root.querySelector(selectors[style])!
  if (style === 'decimal') {
    const pseudo = getComputedStyle(marker, '::before')
    return { color: rgba(pseudo.color), text: pseudo.content }
  }

  const computed = getComputedStyle(marker)
  const frame = marker.getBoundingClientRect()
  return {
    color: rgba(style === 'circle' ? computed.borderTopColor : computed.backgroundColor),
    size: [frame.width, frame.height],
    borderWidth: parseFloat(computed.borderTopWidth),
  }
}
