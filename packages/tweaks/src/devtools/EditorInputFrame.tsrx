/** @jsxImportSource @octane-xplat/jsx */
import { HStack } from '@octane-xplat/ui'
import type { EditorInputFrameProps } from './numeric-input'

export function useStepButtonRef(): ((view: object | null) => void) | undefined {
  return undefined
}

export function EditorInputFrame(props: EditorInputFrameProps): unknown @{
  <HStack className={props.className} web={{ onkeydown: props.onKeyDown }}>
    {props.children}
  </HStack>
}
