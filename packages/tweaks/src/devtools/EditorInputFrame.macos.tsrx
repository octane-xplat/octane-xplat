/** @jsxImportSource @octane-xplat/jsx */
import { useKeyboard } from '@octane-xplat/ui'
import type { EditorInputFrameProps } from './numeric-input'

export function EditorInputFrame(props: EditorInputFrameProps): unknown @{
  const { keyboardProps } = useKeyboard({ onKeyDown: props.onKeyDown })

  <masonview
    className={props.className}
    style={{ display: 'flex', flexDirection: 'row' }}
    {...keyboardProps}
  >
    {props.children}
  </masonview>
}
