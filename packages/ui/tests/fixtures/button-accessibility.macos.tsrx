/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import { interop, NSApplication, NSInvocation, type NSView } from '@octane-xplat/platform/macos'
import { Button, Dialog, Pressable, View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../tools/probe/context'

let swap: (swapped: boolean) => void
let showDialog: (open: boolean) => void
let setLink: (value: string) => void
let setExpanded: (value: boolean | undefined) => void

export default function ButtonAccessibility() @{
  const [swapped, setSwapped] = useState(false)
  const [open, setOpen] = useState(false)
  const [link, editLink] = useState('https://example.com')
  const [expanded, updateExpanded] = useState<boolean | undefined>(false)

  swap = setSwapped
  showDialog = setOpen
  setLink = editLink
  setExpanded = updateExpanded

  <View>
    <Button id="initially-enabled" label="Enabled" isDisabled={swapped} onPress={() => {}} />
    <Button id="initially-disabled" label="Disabled" isDisabled={!swapped} onPress={() => {}} />
    <Pressable
      id="initially-collapsed"
      accessibilityLabel="First disclosure"
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={() => updateExpanded(!expanded)}
    />
    <Pressable
      id="initially-expanded"
      accessibilityLabel="Second disclosure"
      accessibilityRole="button"
      accessibilityState={{ expanded: expanded === undefined ? undefined : !expanded }}
      onPress={() => updateExpanded(!expanded)}
    />
    @if (expanded) {
      <View id="disclosure-content" />
    }
    <Dialog isOpen={open} onOpenChange={setOpen}>
      <Button
        id="save-link"
        label="Save link"
        isDisabled={!URL.canParse(link)}
        onPress={() => {}}
      />
    </Dialog>
  </View>
}

function nativeFlag(
  view: NSView,
  selector: 'isAccessibilityEnabled' | 'isAccessibilityExpanded',
): boolean {
  // Invoke the Objective-C selector AppKit uses to answer AXEnabled or AXExpanded.
  const invocation = NSInvocation.invocationWithMethodSignature(
    view.methodSignatureForSelector(selector),
  )

  const result = new interop.Reference(interop.types.bool, false)

  invocation.selector = selector
  invocation.invokeWithTarget(view)
  invocation.getReturnValue(result)
  return result.value
}

export async function run(ctx: ProbeContext) {
  ctx.assert('background mode', process.env.OCTANE_MACOS_BACKGROUND, '1')
  ctx.assert('AppKit application inactive', NSApplication.sharedApplication.active, false)

  async function mounted(id: string): Promise<NSView> {
    return ctx.waitFor(() => {
      const view: NSView | null = ctx.find(id)

      return view?.window ? view : null
    })
  }

  async function verify(step: string, id: string, view: NSView, expected: boolean) {
    await ctx.waitFor(() => nativeFlag(view, 'isAccessibilityEnabled') === expected)
    ctx.assert(step + ' retains ' + id, ctx.find(id) === view, true)
    ctx.assert(step + ' ' + id + ' role', view.accessibilityRole, 'AXButton')
    ctx.assert(step + ' ' + id + ' exposed as an element', view.isAccessibilityElement(), true)
    ctx.assert(step + ' ' + id + ' bridge getter', view.isAccessibilityEnabled(), expected)
    ctx.assert(
      step + ' ' + id + ' native selector',
      nativeFlag(view, 'isAccessibilityEnabled'),
      expected,
    )
  }

  const enabled = await mounted('initially-enabled')
  const disabled = await mounted('initially-disabled')

  await verify('initial', 'initially-enabled', enabled, true)
  await verify('initial', 'initially-disabled', disabled, false)

  swap(true)
  await verify('swapped', 'initially-enabled', enabled, false)
  await verify('swapped', 'initially-disabled', disabled, true)
  swap(false)
  await verify('restored', 'initially-enabled', enabled, true)
  await verify('restored', 'initially-disabled', disabled, false)

  const first = await mounted('initially-collapsed')
  const second = await mounted('initially-expanded')

  function verifyExpanded(step: string, id: string, view: NSView, expected: boolean) {
    const bridged = view.isAccessibilityExpanded()
    const native = nativeFlag(view, 'isAccessibilityExpanded')

    ctx.record(step + ' ' + id, { bridged, native })
    ctx.assert(step + ' retains ' + id, ctx.find(id) === view, true)
    ctx.assert(step + ' ' + id + ' role', view.accessibilityRole, 'AXButton')
    ctx.assert(step + ' ' + id + ' bridge getter', bridged, expected)
    ctx.assert(step + ' ' + id + ' native selector', native, expected)
  }

  verifyExpanded('initial', 'initially-collapsed', first, false)
  verifyExpanded('initial', 'initially-expanded', second, true)

  setExpanded(true)
  await mounted('disclosure-content')
  verifyExpanded('opened', 'initially-collapsed', first, true)
  verifyExpanded('opened', 'initially-expanded', second, false)

  setExpanded(undefined)
  await ctx.waitFor(() => !ctx.find('disclosure-content'))
  verifyExpanded('cleared', 'initially-collapsed', first, false)
  verifyExpanded('cleared', 'initially-expanded', second, false)

  showDialog(true)

  const save = await mounted('save-link')

  await verify('valid URL', 'save-link', save, true)
  setLink('not a URL')
  await verify('invalid URL', 'save-link', save, false)
  setLink('https://example.org')
  await verify('corrected URL', 'save-link', save, true)
}
