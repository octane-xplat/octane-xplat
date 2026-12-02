/** @jsxImportSource @octane-xplat/jsx */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'octane'
import 'octane/signals'
import './metal-fx.css'
import { Canvas, type CanvasReady } from '@octane-xplat/canvas'
import { View, useColorScheme, useMeasure$, useMediaQuery$ } from '@octane-xplat/ui'
import { ringTime, subscribeToRingClock } from './clock'
import { ringGeometry } from './geometry'
import { bufferSize, observeSurface } from './observe-surface'
import { PRESETS } from './presets'
import { StaticRing } from './StaticRing.tsrx'
import type { MetalFxProps } from './props'
import { useRingActive } from './useRingActive.tsrx'
import { createRingRenderer, type RingRenderer } from './webgl'

/** Draw a decorative liquid-metal ring around a control with Xplat Canvas. */
export function MetalFx({
  preset = 'chromatic',
  theme = 'auto',
  variant = 'button',
  strength = 1,
  paused,
  scale = 1,
  borderRadius,
  children,
  ...frame
}: MetalFxProps): unknown @{
  const measure = useMeasure$()
  const bounds = measure.bounds$.get()
  const width = bounds?.width ?? 0
  const height = bounds?.height ?? 0
  const scheme = useColorScheme()
  const appActive = useRingActive()
  const reducedMotion = useMediaQuery$('(prefers-reduced-motion: reduce)').get()
  const frozen = paused || reducedMotion
  const opacity = Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 1
  const multiplier = Number.isFinite(scale) && scale > 0 ? scale : 1
  const thickness = (variant === 'circle' ? 2 : 1) * multiplier
  const patternScale = (variant === 'circle' ? 1.3 : 1.6) * multiplier
  const palette = PRESETS[preset][theme === 'auto' ? scheme : theme]
  const geometry = useMemo(
    () => ringGeometry(width, height, thickness, patternScale, borderRadius),
    [width, height, thickness, patternScale, borderRadius],
  )

  const [surface, setSurface] = useState<CanvasReady | null>(null)
  const [painted, setPainted] = useState(false)
  const [visible, setVisible] = useState(true)
  const [generation, setGeneration] = useState(0)
  const renderer = useRef<RingRenderer | null>(null)
  const phase = useRef<number | undefined>(undefined)
  const overlayActive = width > 0 && height > 0 && opacity > 0
  const handleReady = useCallback((ready: CanvasReady) => setSurface(ready), [])
  const refs = useMemo(
    () => (frame.ref ? [measure.ref, frame.ref].flat() : measure.ref),
    [measure.ref, frame.ref],
  )

  useLayoutEffect(() => {
    if (!overlayActive) {
      setSurface(null)
      setPainted(false)
    }
  }, [overlayActive])

  useLayoutEffect(() => {
    if (!surface) {
      return
    }

    return observeSurface(surface.canvas, {
      visibility: setVisible,
      context(available) {
        if (available) {
          setGeneration((value) => value + 1)
        } else {
          renderer.current = null
          setPainted(false)
        }
      },
    })
  }, [surface])

  useLayoutEffect(() => {
    if (!surface || !overlayActive) {
      return
    }

    setPainted(false)

    let instance: RingRenderer

    try {
      const gl: WebGLRenderingContext | null = surface.canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        preserveDrawingBuffer: true,
      })

      if (!gl) {
        return
      }

      instance = createRingRenderer(gl)
      renderer.current = instance
    } catch {
      return
    }

    return () => {
      if (renderer.current === instance) {
        renderer.current = null
        instance.dispose()
      }
    }
  }, [surface, generation, overlayActive])

  const bufferWidth = overlayActive ? bufferSize(width) : 0
  const bufferHeight = overlayActive ? bufferSize(height) : 0

  useLayoutEffect(() => {
    if (!surface || !overlayActive || !appActive || !visible || !renderer.current) {
      return
    }

    let stop: (() => void) | undefined
    let didPaint = false
    const paint = (time: number) => {
      const instance = renderer.current

      if (!instance) {
        stop?.()
        return
      }

      try {
        if (instance.draw(geometry, palette, opacity, time)) {
          phase.current = time
          if (!didPaint) {
            didPaint = true
            setPainted(true)
          }
        }
      } catch {
        renderer.current = null
        stop?.()
        setPainted(false)
        instance.dispose()
      }
    }

    paint(frozen ? (phase.current ?? ringTime()) : ringTime())
    if (!frozen && renderer.current) {
      stop = subscribeToRingClock(paint)
    }

    return stop
  }, [
    surface,
    generation,
    geometry,
    palette,
    opacity,
    overlayActive,
    appActive,
    visible,
    frozen,
    bufferWidth,
    bufferHeight,
  ])

  <View {...frame} className={['vx-metal-fx', frame.className]} ref={refs}>
    @if (overlayActive && !painted) {
      <StaticRing
        style={{
          width,
          height,
          borderRadius: geometry.radius,
          borderWidth: thickness,
          borderColor: palette.colors[3],
          borderStyle: 'solid',
          opacity,
        }}
      />
    }
    {children}
    @if (overlayActive) {
      <Canvas
        className="vx-metal-fx-overlay"
        width={bufferWidth}
        height={bufferHeight}
        style={{ width, height, opacity: painted ? 1 : 0 }}
        decorative
        onReady={handleReady}
      />
    }
  </View>
}
