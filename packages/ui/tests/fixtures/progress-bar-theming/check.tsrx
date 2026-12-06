/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import { ProgressBar, View, useThemeScheme } from '@octane-xplat/ui'
import { appearance, read, setup } from './host'
import '@octane-xplat/ui/theme/chrome.css'
import './colors.css'
import type { ProbeContext } from '../../../../../tools/probe/context'

const variants = ['accent', 'neutral', 'success', 'warning', 'error'] as const
const expectedFrames = [
  [228, 8],
  [85.5, 8],
]

let removeTheming: () => void
let clearRange: () => void

export default function Probe() @{
  const scheme = useThemeScheme()
  const [isThemed, setIsThemed] = useState(true)
  const [isIndeterminate, setIsIndeterminate] = useState(false)

  removeTheming = () => setIsThemed(false)
  clearRange = () => setIsIndeterminate(true)

  <View className={scheme === 'dark' ? 'dark' : undefined}>
    @for (const variant of variants; key variant) {
      <ProgressBar
        id={variant}
        style={{ width: 228 }}
        label="Items processed"
        value={3}
        max={8}
        isLabelHidden
        variant={variant}
      />
    }
    <ProgressBar
      id="themed"
      className={isThemed ? 'atom-spiffy-progress' : undefined}
      style={{ width: 228 }}
      label="Items processed"
      value={3}
      max={8}
      isLabelHidden
      isIndeterminate={isIndeterminate}
      variant="success"
    />
  </View>
}

export async function run(ctx: ProbeContext) {
  const native = ctx.target === 'macos'
  setup(ctx)
  await ctx.waitFor(() => ctx.find('themed'))

  const originals = Object.fromEntries([...variants, 'themed'].map((id) => [id, ctx.find(id)]))
  for (const [pass, mode] of (['light', 'dark', 'light'] as const).entries()) {
    const restored = pass === 2
    if (restored) removeTheming()
    await appearance(ctx, mode)
    const dark = mode === 'dark'
    await new Promise((resolve) => setTimeout(resolve, 300))
    const track = native ? (dark ? '#2e2e2e' : '#eaeaea') : (dark ? '#f2f4f619' : '#05365919')
    const fills = native
      ? [dark ? '#ededed' : '#171717', dark ? '#a1a1a1' : '#666666', '#15803d', '#b45309', '#dc2626']
      : [dark ? '#2694fe' : '#0064e0', dark ? '#aaafb5' : '#4e606f', '#0d8626', dark ? '#f2c00b' : '#e9af08', dark ? '#f5394f' : '#e3193b']
    for (const [index, id] of [...variants, 'themed'].entries()) {
      const actual = read(ctx, id)
      const description = restored ? 'restored ' + id : mode + ' ' + id
      ctx.record(description, actual)
      ctx.assert(description + ' same host', ctx.find(id) === originals[id], true)
      const defaultFill = fills[id === 'themed' ? variants.indexOf('success') : index]
      const colors = id === 'themed' && !restored
        ? (dark ? ['#234567', '#765432'] : ['#123456', '#654321'])
        : [track, defaultFill]
      ctx.assert(description + ' colors', JSON.stringify(actual.colors), JSON.stringify(colors))
      ctx.assert(description + ' dimensions', JSON.stringify(actual.frames), JSON.stringify(expectedFrames))
      const [role, name, min, value, max] = actual.ax
      ctx.assert(description + ' role', role, native ? 'AXProgressIndicator' : 'progressbar')
      ctx.assert(description + ' name', name, 'Items processed')
      ctx.assert(description + ' minimum', min == null ? null : Number(min), 0)
      ctx.assert(description + ' value', Number(value), 3)
      ctx.assert(description + ' maximum', Number(max), 8)
    }
  }
  clearRange()
  const unknown = await ctx.waitFor(() => {
    const actual = read(ctx, 'themed')
    return actual.ax.slice(2).every((value) => value == null) ? actual : null
  })
  ctx.record('indeterminate accessibility', unknown.ax)
  ctx.assert('indeterminate name', unknown.ax[1], 'Items processed')
}
