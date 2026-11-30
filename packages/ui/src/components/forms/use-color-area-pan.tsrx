import { useRef } from 'octane'
import { useControlPan, type ControlPanBinding } from '../../gestures/control.tsrx'
import type { Point } from '../../gestures/types'
import type { ColorAreaViewProps } from '../../internal-props'
import { clampHsb, type Hsb } from '../../theme/color'

export function useColorAreaPan(
  props: ColorAreaViewProps,
  bounds: () => { width: number; height: number } | null | undefined,
  onStart?: () => void,
): ControlPanBinding {
  const drag = useRef<{ initial: Hsb; last?: Hsb } | null>(null)
  const absolute = props.shouldSelectOnPress === true
  const at = (position: Point, size: { width: number; height: number }) =>
    clampHsb({ h: props.hsb.h, s: position.x / size.width, b: 1 - position.y / size.height })
  const tap = (position: Point) => {
    const size = bounds()
    if (props.isDisabled || !size || size.width <= 0 || size.height <= 0) return
    onStart?.()
    props.onHsb(at(position, size))
    props.onHsbEnd()
  }

  return useControlPan(
    {
      axis: 'both',
      enabled: !props.isDisabled,
      onTap: absolute ? tap : undefined,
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
      const position = event.positionLocal
      const shouldUpdate = event.phase === 'update' || (absolute && !event.cancelled)
      if (!props.isDisabled && shouldUpdate && size && size.width > 0 && size.height > 0) {
        const next = absolute
          ? position && at(position, size)
          : clampHsb({
              h: props.hsb.h,
              s: session.initial.s + event.translation.x / size.width,
              b: session.initial.b - event.translation.y / size.height,
            })
        if (next && (!absolute || next.s !== session.last?.s || next.b !== session.last?.b)) {
          session.last = next
          props.onHsb(next)
        }
      }

      if (event.phase === 'finish') {
        drag.current = null
        if (!absolute || session.last) props.onHsbEnd()
      }
    },
  )
}
