/** @jsxImportSource @octane-xplat/jsx */
import { useCallback, useRef } from 'octane'
import type { NSView } from '@octane-xplat/platform/macos'
import { useKeyboard } from '@octane-xplat/ui'
import type { EditorInputFrameProps } from './numeric-input'

type TabStopBridge = { suppressTabStop?(view: NSView): () => void }

export function useStepButtonRef(): (view: object | null) => void {
  const host = useRef<NSView | null>(null)
  const release = useRef<(() => void) | undefined>(undefined)

  return useCallback((view: object | null) => {
    // Button refs on AppKit point at the native NSView.
    const next = view as NSView | null
    const previous = host.current
    if (next === previous) return

    release.current?.()
    const bridge: TabStopBridge | undefined = Reflect.get(globalThis, '__xplatAppKit')
    release.current = next ? bridge?.suppressTabStop?.(next) : undefined
    host.current = next
    previous?.window?.recalculateKeyViewLoop()
    next?.window?.recalculateKeyViewLoop()
  }, [])
}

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
