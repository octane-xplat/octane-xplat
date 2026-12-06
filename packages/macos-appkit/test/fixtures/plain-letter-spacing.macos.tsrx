/** @jsxImportSource @octane-xplat/jsx */
import { inspectNativeScriptNodes } from '@octane-xplat/nativescript-octane'
import {
  NSFontAttributeName,
  NSKernAttributeName,
  NSParagraphStyleAttributeName,
  type NSAttributedString,
  type NSTextField,
  type NSTextView,
} from '@octane-xplat/platform/macos'

import { Heading, RichTextSpan, TextInput, View } from '@octane-xplat/ui'
import { useSignal$ } from 'octane/signals/client'
import type { ProbeContext } from '../../../../tools/probe/context'

const initialText = 'Heading probe'
let updateSpacing: (value: number | undefined) => void
let showRun: (value: boolean) => void
let setTitle: (value: string) => void
const events: string[] = []

export default function Case() {
  const spacing$ = useSignal$<number | undefined>(-0.8)
  const rich$ = useSignal$(true)
  const title$ = useSignal$(initialText)

  updateSpacing = (value) => spacing$.set(value)
  showRun = (value) => rich$.set(value)
  setTitle = (value) => title$.set(value)

  const spacing = spacing$.get()
  const metrics = { fontSize: 32, lineHeight: 35 }
  const style = spacing === undefined ? metrics : { ...metrics, letterSpacing: spacing }

  return (
    <View>
      <Heading id="plain" level={1} {style}>
        {title$.get()}
      </Heading>
      <Heading id="run" level={1} {style}>
        @if (rich$.get()) {
          <RichTextSpan text={initialText} style={{ letterSpacing: -0.8 }} />
        } @else {
          <>{initialText}</>
        }
      </Heading>
      <TextInput
        id="input"
        value={title$.get()}
        {style}
        onChange={(value) => {
          events.push(value)
          title$.set(value)
        }}
        onFocus={() => events.push('focus')}
        onBlur={() => events.push('blur')}
      />
    </View>
  )
}

function node(id: string) {
  return [...inspectNativeScriptNodes()].find((candidate) => candidate.props.id === id)
}

function kern(text: NSAttributedString | null, index = 0) {
  return text?.length ? text.attributeAtIndexEffectiveRange(NSKernAttributeName, index, null) : null
}

export async function run(ctx: ProbeContext) {
  await ctx.waitFor(() => node('input')?.view?.nativeViewProtected?.stringValue === initialText)

  const plain: NSTextField = node('plain')?.view?.nativeViewProtected
  const run: NSTextField = node('run')?.view?.nativeViewProtected
  const input: NSTextField = node('input')?.view?.nativeViewProtected
  const window = input.window

  for (const [id, field] of [
    ['plain', plain],
    ['input', input],
  ] as const) {
    ctx.assert(`${id} inline style`, Reflect.get(node(id)?.props.style, 'letterSpacing'), -0.8)
    ctx.assert(`${id} Core style`, Reflect.get(node(id)?.view, 'style').letterSpacing, -0.8)
    ctx.assert(`${id} native tracking at mount`, kern(field.attributedStringValue), -0.8)
  }

  ctx.assert('run tracking at mount', kern(run.attributedStringValue), -0.8)

  const tightHeadingWidth = plain.intrinsicContentSize.width
  const tightCellWidth = input.cell.cellSize.width

  updateSpacing(1.25)
  await ctx.waitFor(() => node('input')?.view?.style.letterSpacing === 1.25)
  ctx.assert(
    'looser tracking widens the heading',
    plain.intrinsicContentSize.width > tightHeadingWidth,
    true,
  )

  ctx.assert(
    'looser tracking widens the input cell',
    input.cell.cellSize.width > tightCellWidth,
    true,
  )

  ctx.assert('field keeps plain text editing', input.allowsEditingTextAttributes, false)

  updateSpacing(-0.8)
  await ctx.waitFor(() => node('input')?.view?.style.letterSpacing === -0.8)

  ctx.assert('focus accepted', window.makeFirstResponder(input), true)

  const editor: NSTextView = await ctx.waitFor(() => input.currentEditor())

  editor.setSelectedRange({ location: 2, length: 3 })
  ctx.assert('field editor initial tracking', kern(editor.textStorage), -0.8)

  const layout = editor.layoutManager
  const container = editor.textContainer

  layout.ensureLayoutForTextContainer(container)

  const tightEditorWidth = layout.usedRectForTextContainer(container).size.width

  updateSpacing(1.25)
  await ctx.waitFor(() => node('plain')?.view?.style.letterSpacing === 1.25)
  ctx.assert('plain heading update', kern(plain.attributedStringValue), 1.25)
  ctx.assert(
    'plain heading font',
    plain.attributedStringValue.attributeAtIndexEffectiveRange(NSFontAttributeName, 0, null)
      ?.pointSize,
    32,
  )

  ctx.assert(
    'plain heading line height',
    plain.attributedStringValue.attributeAtIndexEffectiveRange(
      NSParagraphStyleAttributeName,
      0,
      null,
    )?.minimumLineHeight,
    35,
  )

  ctx.assert('run overrides updated heading style', kern(run.attributedStringValue), -0.8)
  ctx.assert('focused field update', kern(input.attributedStringValue), 1.25)
  ctx.assert('live editor update', kern(editor.textStorage), 1.25)
  layout.ensureLayoutForTextContainer(container)
  ctx.assert(
    'looser tracking widens live text',
    layout.usedRectForTextContainer(container).size.width > tightEditorWidth,
    true,
  )

  ctx.assert('focus is retained', window.firstResponder === editor, true)
  ctx.assert('selection start is retained', editor.selectedRange.location, 2)
  ctx.assert('selection length is retained', editor.selectedRange.length, 3)
  ctx.assert('style update emits no editing events', events.join(','), 'focus')

  editor.insertTextReplacementRange('xyz', { location: 2, length: 3 })

  const edited = 'Hexyzng probe'

  await ctx.waitFor(() => plain.stringValue === edited)
  ctx.assert('change callback receives edited value once', events.join(','), 'focus,' + edited)
  ctx.assert('inserted text keeps tracking', kern(editor.textStorage, 2), 1.25)
  ctx.assert('heading text replacement keeps tracking', kern(plain.attributedStringValue), 1.25)

  showRun(false)
  await ctx.waitFor(
    () =>
      node('run')?.view?.nativeViewProtected === run && kern(run.attributedStringValue) === 1.25,
  )

  ctx.assert('removing rich runs restores parent tracking', kern(run.attributedStringValue), 1.25)
  showRun(true)
  await ctx.waitFor(() => kern(run.attributedStringValue) === -0.8)

  updateSpacing(0)
  await ctx.waitFor(() => node('plain')?.view?.style.letterSpacing === 0)
  ctx.assert('zero clears heading', kern(plain.attributedStringValue), null)
  ctx.assert('zero clears focused field', kern(input.attributedStringValue), null)
  ctx.assert('zero clears live editor', kern(editor.textStorage, 2), null)
  ctx.assert('zero leaves run override intact', kern(run.attributedStringValue), -0.8)

  updateSpacing(-0.5)
  await ctx.waitFor(() => node('plain')?.view?.style.letterSpacing === -0.5)
  ctx.assert('tracking reapplies while focused', kern(editor.textStorage), -0.5)
  window.makeFirstResponder(null)
  ctx.assert('blur preserves tracking on field', kern(input.attributedStringValue), -0.5)
  ctx.assert('blur preserves the edited text', input.stringValue, edited)
  ctx.assert(
    'editing emits one focus, change and blur',
    events.join(','),
    'focus,' + edited + ',blur',
  )

  ctx.assert('focus can return after editing', window.makeFirstResponder(input), true)

  const reopened: NSTextView = await ctx.waitFor(() => input.currentEditor())

  updateSpacing(undefined)
  await ctx.waitFor(() => node('plain')?.view?.style.letterSpacing === 0)
  ctx.assert('removal clears heading tracking', kern(plain.attributedStringValue), null)
  ctx.assert('removal clears live editor tracking', kern(reopened.textStorage), null)
  ctx.assert('removal retains the field editor', window.firstResponder === reopened, true)
  window.makeFirstResponder(null)
  ctx.assert('removal clears unfocused field tracking', kern(input.attributedStringValue), null)
  ctx.assert('removal leaves run override intact', kern(run.attributedStringValue), -0.8)

  setTitle('Replacement')
  await ctx.waitFor(() => input.stringValue === 'Replacement')
  ctx.assert('replacement remains plain after removal', kern(input.attributedStringValue), null)
}
