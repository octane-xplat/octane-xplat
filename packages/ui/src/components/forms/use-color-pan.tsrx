import { useRef } from 'octane'
import { useControlPan, type ControlPanBinding } from '../../gestures/control.tsrx'
import type { ColorAreaViewProps } from '../../internal-props'
import { clampHsb, type Hsb } from '../../theme/color'

export function useColorPan(
  props: ColorAreaViewProps,
  channel: 'area' | 'hue',
  bounds: () => { width: number; height: number } | null | undefined,
  onStart?: () => void,
): ControlPanBinding {
  const drag = useRef<{ initial: Hsb; last?: Hsb } | null>(null)
  const absolute = props.shouldSelectOnPress === true

  return useControlPan(
    {
      // Both axes allow the absolute control to claim a stationary pointer.
      axis: absolute || channel === 'area' ? 'both' : 'x',
      enabled: !props.isDisabled,
      activationDistance: absolute ? 0 : undefined,
    },
    (event) => {
      if (event.phase === 'start') {
        if (!props.isDisabled) {
          drag.current = { initial: props.hsb }
          onStart?.()
        }
        return
      }

      const session = drag.current
      if (!session) return

      const size = bounds()
      const position = absolute ? event.positionLocal : event.translation
      const shouldUpdate = event.phase === 'update' || (absolute && !event.cancelled)
      if (
        !props.isDisabled &&
        shouldUpdate &&
        position &&
        size &&
        size.width > 0 &&
        (channel === 'hue' || size.height > 0)
      ) {
        const x = position.x / size.width
        const next = clampHsb(
          channel === 'hue'
            ? { ...props.hsb, h: (absolute ? 0 : session.initial.h) + x * 360 }
            : {
                h: session.initial.h,
                s: (absolute ? 0 : session.initial.s) + x,
                b: (absolute ? 1 : session.initial.b) - position.y / size.height,
              },
        )
        const last = session.last
        if (!absolute || !last || next.h !== last.h || next.s !== last.s || next.b !== last.b) {
          session.last = next
          props.onHsb(next)
        }
      }

      if (event.phase === 'finish') {
        drag.current = null
        if (!absolute || session.last) props.onHsbEnd(session.last)
      }
    },
  )
}
