/** @jsxImportSource @octane-xplat/jsx */
import { useLayoutEffect, useState } from 'octane'
import type { CSSProperties } from 'octane/jsx-runtime'
import { useMotionValue, useMotionValueEvent, useReducedMotion } from '@octane-xplat/motion'
import { Switch, type SwitchProps } from '@octane-xplat/ui'

export function DevtoolsSwitch(
  props: Pick<SwitchProps, 'label' | 'accessibilityLabel' | 'isDisabled' | 'onChange'> & {
    value: boolean
  },
): unknown @{
  const target = props.value ? 16 : 0
  const position = useMotionValue(target)
  const [offset, setOffset] = useState(target)
  const reducedMotion = useReducedMotion()
  const style: CSSProperties & { '--dt-switch-offset': string } = {
    '--dt-switch-offset': `${offset}px`,
  }

  useMotionValueEvent(position, 'change', setOffset)
  useLayoutEffect(() => {
    if (reducedMotion || position.get() === target) {
      position.jump(target)
    } else {
      position.animate(target, { duration: 0.16, ease: 'easeOut' })
    }
  }, [position, target, reducedMotion])

  <Switch {...props} size="sm" className="dt-animated-switch" {style} />
}
