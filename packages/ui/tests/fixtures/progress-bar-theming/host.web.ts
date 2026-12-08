import { applyThemeClasses, setThemePreference } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../../tools/probe/context'

export function setup(ctx: ProbeContext) {
  ctx.onCleanup(applyThemeClasses(document.documentElement))
  ctx.onCleanup(() => setThemePreference('system'))
}

export function appearance(ctx: ProbeContext, mode: 'light' | 'dark') {
  setThemePreference(mode)
  ctx.assert('document theme', document.documentElement.classList.contains('dark'), mode === 'dark')
}

function hex(channels: number[]): string {
  return '#' + channels.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')
}

export function read(ctx: ProbeContext, id: string) {
  const root: HTMLElement = ctx.find(id)
  const track = root.querySelector('.vx-progressbar-track')!
  const fill = root.querySelector('.vx-progressbar-fill')!
  const accessible = root.querySelector('[role="progressbar"]')!
  return {
    colors: [track, fill].map((view) => {
      const [red, green, blue, alpha = 1] = getComputedStyle(view)
        .backgroundColor.match(/[\d.]+/g)!
        .map(Number)
      const channels = [red, green, blue]
      if (alpha !== 1) {
        channels.push(alpha * 255)
      }
      return hex(channels)
    }),
    frames: [track, fill].map((view) => [
      view.getBoundingClientRect().width,
      view.getBoundingClientRect().height,
    ]),
    ax: ['role', 'aria-label', 'aria-valuemin', 'aria-valuenow', 'aria-valuemax'].map((key) =>
      accessible.getAttribute(key),
    ),
  }
}
