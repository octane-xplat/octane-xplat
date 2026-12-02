/** @jsxImportSource @octane-xplat/jsx */
import { useEffect, useMemo, useRef, useState } from 'octane'
import { Canvas2D, type Canvas2DSurface } from '@octane-xplat/canvas'
import { motionClock } from '@octane-xplat/platform/motion-clock'
import 'octane/signals'
import { View, useMediaQuery$, useThemeScheme } from '@octane-xplat/ui'
import { MODE_FRAMES } from './engine/registry'
import { frameMarks } from './frame'
import { resolvePreset } from './presets'
import type { OrbState, ThinkingOrbProps } from './props'
import { useOrbVisibility } from './visibility.tsrx'

const labels: Record<OrbState, string> = {
  working: 'Working…',
  searching: 'Searching…',
  solving: 'Solving…',
  listening: 'Listening…',
  connecting: 'Connecting…',
  weaving: 'Weaving…',
  composing: 'Composing…',
  breathing: 'Thinking…',
  shaping: 'Shaping…',
}

export function ThinkingOrb(props: ThinkingOrbProps): unknown @{
  const state = props.state ?? 'working'
  const size = props.size ?? 64
  const scheme = useThemeScheme()
  const dark =
    (props.theme === undefined || props.theme === 'auto' ? scheme : props.theme) === 'dark'

  const reduced = useMediaQuery$('(prefers-reduced-motion: reduce)').get()
  const visibility = useOrbVisibility()
  const [surface, setSurface] = useState<Canvas2DSurface | null>(null)
  const receiveSurface = useMemo(() => (value: Canvas2DSurface | null) => setSurface(value), [])
  const phase = useRef(0)
  const speed = Number.isFinite(props.speed) ? Math.max(0, props.speed ?? 1) : 1

  useEffect(() => {
    if (!surface) {
      return
    }

    const preset = resolvePreset(state, size)
    const build = MODE_FRAMES[preset.mode]
    const paint = (time: number) =>
      surface.present(frameMarks(build(size, time, preset.opts), dark))

    paint(reduced ? 0.6 : phase.current)

    if (reduced || props.paused || !visibility.visible || speed === 0) {
      return
    }

    let frame = 0
    let last = motionClock.now()
    const tick = () => {
      const now = motionClock.now()

      phase.current += ((now - last) * preset.speed * speed) / 1000
      last = now
      paint(phase.current)
      frame = motionClock.request(tick)
    }

    frame = motionClock.request(tick)
    return () => motionClock.cancel(frame)
  }, [surface, state, size, dark, reduced, props.paused, visibility.visible, speed])

  <View
    id={props.id}
    className={props.className}
    style={
      typeof props.style === 'string'
        ? `width:${size}px;height:${size}px;${props.style}`
        : { width: size, height: size, ...props.style }
    }
    ref={visibility.ref}
    accessible
    accessibilityRole="progressbar"
    accessibilityLabel={props.accessibilityLabel ?? labels[state]}
  >
    <Canvas2D
      width={size}
      height={size}
      style={{ width: '100%', height: '100%' }}
      onReady={receiveSurface}
    />
  </View>
}
