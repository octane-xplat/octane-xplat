/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { KbdProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { TextSlot } from '../forms/text-slot.tsrx'

/** Kbd — keyboard key glyph. */
export function Kbd(props: KbdProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  <masonview
    ref={cornerSurface.withRef(
      (v: any) =>
        void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props)),
    )}
    id={props.id}
    className={[cornerSurface.className, 'vx-kbd', props.className]}
    style={mergeStyle({ display: 'flex' }, props.style)}
  >
    <TextSlot>{props.children}</TextSlot>
  </masonview>
}
