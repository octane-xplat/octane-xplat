/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { KbdProps } from '../../props'
import { TextSlot } from '../forms/text-slot.tsrx'
const aliases: Record<string, string> = {
  mod: '⌘',
  cmd: '⌘',
  command: '⌘',
  ctrl: 'Ctrl',
  control: 'Ctrl',
  shift: '⇧',
  alt: '⌥',
  option: '⌥',
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
  enter: '↩',
  return: '↩',
  escape: 'Esc',
  esc: 'Esc',
  space: 'Space',
  backspace: '⌫',
  delete: 'Del',
  tab: 'Tab',
}

/** Kbd — key glyph; `keys="mod+k"` renders one cap per chord segment. */
export function Kbd(props: KbdProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const caps =
    props.keys != null
      ? props.keys
          .split('+')
          .map((k: string) => aliases[k.trim().toLowerCase()] ?? k.trim().toUpperCase())
      : null

  <masonview
    ref={cornerSurface.ref}
    id={props.id}
    className={[cornerSurface.className, 'vx-kbd-group', props.className]}
    style={props.style}
  >
    {caps ? (
      caps.map((cap: string, i: number) => <label key={i} className="vx-kbd" text={cap} />)
    ) : (
      <TextSlot className="vx-kbd-text">{props.children}</TextSlot>
    )}
  </masonview>
}
