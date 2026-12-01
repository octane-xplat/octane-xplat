/** @jsxImportSource @octane-xplat/jsx */
import { VStack } from '@octane-xplat/ui'

import type { ActionKeyboardProps } from './props'

export function ActionKeyboard(props: ActionKeyboardProps) @{
  <VStack
    className="dt-action-launch"
    web={{
      onkeydown: (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) {
          return
        }

        event.preventDefault()
        event.stopPropagation()
        props.onEscape()
      },
    }}
  >
    {props.children}
  </VStack>
}

export function focusActionRow(view: object | undefined) {
  const target = view as { focus?: (options: { preventScroll: boolean }) => void } | undefined

  target?.focus?.({ preventScroll: true })
}
