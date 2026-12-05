/** @jsxImportSource @octane-xplat/jsx */
import { Kbd, Text, View } from '@octane-xplat/ui'
import '@octane-xplat/ui/theme/tokens.css'
import type { ProbeContext } from '../../../../../tools/probe/context'
import { keyLabels } from './key-labels'

export default function ShortcutKeys() {
  return (
    <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
      <Kbd id="raw">⌘F</Kbd>
      <Kbd id="wrapped">
        <Text type="inherit">⌘G</Text>
      </Kbd>
      <Kbd id="empty" />
    </View>
  )
}

export async function run(ctx: ProbeContext) {
  await ctx.mount(ShortcutKeys)
  await ctx.waitFor(() => ctx.find('empty'))

  const raw = ctx.inspect('raw').frame!
  const wrapped = ctx.inspect('wrapped').frame!
  const empty = ctx.inspect('empty').frame!
  const rawLabels = keyLabels(ctx, 'raw')
  const wrappedLabels = keyLabels(ctx, 'wrapped')

  ctx.record('kbd', { raw, wrapped, empty, rawLabels, wrappedLabels })
  ctx.assert('Kbd mounts its plain string child exactly once', rawLabels.join('|'), '⌘F')
  ctx.assert('Kbd mounts its explicit Text child exactly once', wrappedLabels.join('|'), '⌘G')
  ctx.assert('Plain text contributes to Kbd width', raw.width > empty.width, true)
  ctx.assert('Explicit Text contributes to Kbd width', wrapped.width > empty.width, true)
}
