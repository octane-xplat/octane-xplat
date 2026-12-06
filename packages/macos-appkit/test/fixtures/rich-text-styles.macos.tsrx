/** @jsxImportSource @octane-xplat/jsx */
import {
  NSAppearance,
  NSBackgroundColorAttributeName,
  NSColorSpace,
  NSFontAttributeName,
  NSLinkAttributeName,
  type NSAccessibilityCustomAction,
  type NSColor,
  type NSTextField,
} from '@octane-xplat/platform/macos'

import { RichText, RichTextSpan, View } from '@octane-xplat/ui'
import { useSignal$ } from 'octane/signals/client'
import type { ProbeContext } from '../../../../tools/probe/context'
import './rich-text-styles.macos.css'

type Cue = 'first' | 'second' | 'none'
let setCue: (cue: Cue) => void
const presses: Cue[] = []

export default function Case() {
  const cue$ = useSignal$<Cue>('first')

  setCue = (cue) => cue$.set(cue)

  return (
    <View className="qa-speech-scope">
      <RichText id="plain">
        <RichTextSpan
          text="First "
          className={cue$.get() === 'first' ? 'qa-span-fill' : undefined}
          onPress={() => presses.push('first')}
        />
        <RichTextSpan
          text="Second"
          className={cue$.get() === 'second' ? 'qa-span-fill' : undefined}
          onPress={() => presses.push('second')}
        />
      </RichText>
      <RichText id="inline">
        <RichTextSpan
          text="Inline control"
          className="qa-span-fill"
          style={cue$.get() === 'none' ? undefined : { backgroundColor: '#00ff00' }}
          onPress={() => {}}
        />
      </RichText>
      <RichText id="mixed">
        <RichTextSpan
          text="Active sentence"
          className={{
            'atom-speech-text': true,
            'atom-speech-current': cue$.get() !== 'none',
          }}
          onPress={() => {}}
        />
      </RichText>
    </View>
  )
}

function attribute(label: NSTextField, name: string, position: number) {
  return label.attributedStringValue.attributeAtIndexEffectiveRange(name, position, null)
}

function rgba(label: NSTextField, position = 0) {
  const color: NSColor | null = attribute(label, NSBackgroundColorAttributeName, position)
  const srgb = color?.colorUsingColorSpace(NSColorSpace.sRGBColorSpace)

  return srgb
    ? [srgb.redComponent, srgb.greenComponent, srgb.blueComponent, srgb.alphaComponent]
        .map((channel) => Math.round(channel * 255))
        .join(',')
    : null
}

export async function run(ctx: ProbeContext) {
  await ctx.waitFor(() => ctx.find('mixed')?.attributedStringValue?.length > 0)

  const plain: NSTextField = ctx.find('plain')
  const inline: NSTextField = ctx.find('inline')
  const mixed: NSTextField = ctx.find('mixed')
  const dark =
    mixed.effectiveAppearance.bestMatchFromAppearancesWithNames([
      'NSAppearanceNameAqua',
      'NSAppearanceNameDarkAqua',
    ]) === 'NSAppearanceNameDarkAqua'

  ctx.assert('class background at mount', rgba(plain), '255,0,255,255')
  ctx.assert(
    'descendant selector supplies font size',
    attribute(plain, NSFontAttributeName, 0)?.pointSize,
    23,
  )

  ctx.assert('unclassed sibling at mount', rgba(plain, 6), null)
  ctx.assert('inline wins over class', rgba(inline), '0,255,0,255')
  ctx.assert('original sentence declaration', rgba(mixed), dark ? '94,157,235,56' : '23,104,207,33')

  setCue('second')
  await ctx.waitFor(() => rgba(plain, 6) !== null)
  ctx.assert('removed class clears first run', rgba(plain), null)
  ctx.assert('added class paints second run', rgba(plain, 6), '255,0,255,255')
  ctx.assert(
    'first link survives class removal',
    String(attribute(plain, NSLinkAttributeName, 0)),
    'octane-span://0',
  )

  ctx.assert(
    'second link survives class addition',
    String(attribute(plain, NSLinkAttributeName, 6)),
    'octane-span://1',
  )

  const actions: readonly NSAccessibilityCustomAction[] = plain.accessibilityCustomActions
  const second = actions[1]

  ctx.assert(
    'restyled link action activates',
    Reflect.get(second.target, String(second.selector)).call(second.target, second),
    true,
  )

  ctx.assert('restyled link calls its own handler', presses.join(','), 'second')

  setCue('none')
  await ctx.waitFor(() => rgba(plain, 6) === null)
  ctx.assert('removing inline reveals class', rgba(inline), '255,0,255,255')
  ctx.assert('original sentence class clears', rgba(mixed), null)
  ctx.assert('text owner stays mounted', ctx.find('plain') === plain, true)
  ctx.assert('text stays intact', String(plain.attributedStringValue.string), 'First Second')

  // Override the window's appearance only. The inherited accent still follows
  // the app's media query, so the alpha change isolates the other light-dark arm.
  const window = mixed.window
  const originalAppearance = window.appearance

  ctx.onCleanup(() => {
    window.appearance = originalAppearance
  })

  window.appearance = NSAppearance.appearanceNamed(
    dark ? 'NSAppearanceNameAqua' : 'NSAppearanceNameDarkAqua',
  )

  setCue('first')
  await ctx.waitFor(() => rgba(mixed) !== null)
  ctx.assert(
    'original declaration selects the other appearance arm on update',
    rgba(mixed),
    dark ? '94,157,235,33' : '23,104,207,56',
  )
}
