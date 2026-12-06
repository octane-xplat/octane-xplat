/** @jsxImportSource @octane-xplat/jsx */
import { List, ListItem, View, setThemePreference, useThemeScheme } from '@octane-xplat/ui'
import { readMarker, setAppearance, defaultColor } from './host'
import '@octane-xplat/ui/theme/chrome.css'
import './colors.css'
import type { ProbeContext } from '../../../../../tools/probe/context'

const styles = ['disc', 'circle', 'decimal'] as const
const customColor = [18, 101, 153, 255]

export default function Probe() @{
  const scheme = useThemeScheme()

  <View id="marker-palette" className={scheme === 'dark' ? 'dark' : 'xds-light'}>
    @for (const style of styles; key style) {
      <List id={style} listStyle={style} start={7}>
        <ListItem label="Default marker" />
      </List>
    }
    @for (const style of styles; key style) {
      <List id={`custom-${style}`} className="custom-marker-color" listStyle={style} start={7}>
        <ListItem label="Custom marker" />
      </List>
    }
  </View>
}

export async function run(ctx: ProbeContext) {
  ctx.onCleanup(() => setThemePreference('system'))
  const modes = ['light', 'dark', 'light'] as const
  for (const [pass, mode] of modes.entries()) {
    const phase = pass === 2 ? 'restored light' : mode
    await setAppearance(ctx, mode)
    setThemePreference(mode)
    await ctx.waitFor(() => ctx.find('custom-decimal'))
    const measured = styles.flatMap((style) => [
      { id: style, ...readMarker(ctx, style, style) },
      { id: `custom-${style}`, ...readMarker(ctx, `custom-${style}`, style) },
    ])
    ctx.record(`${phase} markers`, measured)
    const defaults = defaultColor(ctx, mode)
    for (const marker of measured) {
      const color = marker.id.startsWith('custom-') ? customColor : defaults
      const name = `${phase} ${marker.id}`
      ctx.assert(`${name} color`, JSON.stringify(marker.color), JSON.stringify(color))
      if (marker.id.endsWith('decimal')) {
        const text = ctx.target === 'macos' ? '7.' : 'counter(vx-list) "."'
        ctx.assert(`${name} text`, marker.text, text)
      } else {
        ctx.assert(`${name} size`, JSON.stringify(marker.size), '[6,6]')
        if (marker.id.endsWith('circle')) {
          ctx.assert(`${name} border width`, marker.borderWidth, 1)
        }
      }
    }
  }
}
