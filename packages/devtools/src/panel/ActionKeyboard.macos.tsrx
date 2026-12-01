/** @jsxImportSource @octane-xplat/jsx */
import type { NSView } from '@octane-xplat/platform/macos'
import { useKeyboard } from '@octane-xplat/ui'
import type { ActionKeyboardProps } from './props'

export function ActionKeyboard(props: ActionKeyboardProps) @{
  const { keyboardProps } = useKeyboard({
    onKeyDown(event) {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      props.onEscape()
    },
  })

  <masonview className="dt-action-launch" {...keyboardProps}>
    {props.children}
  </masonview>
}

export function focusActionRow(view: object | undefined) {
  const target = view as NSView | undefined

  if (target) {
    target.window?.makeFirstResponder(target)
  }
}
