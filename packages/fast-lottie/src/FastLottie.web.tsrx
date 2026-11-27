/** @jsxImportSource @octane-xplat/jsx/dom */
import './fast-lottie.css'
import { useEffect, useRef } from 'octane'
import type { JSX } from 'octane/jsx-runtime'
import type { FastLottieProps } from './props'
import { acquireScene, releaseScene, renderFrame } from './raster.web'

export function FastLottie(props: FastLottieProps): JSX.Element @{
  const target = useRef<HTMLCanvasElement | null>(null)
  const latest = useRef(props)
  latest.current = props
  const invalidate = useRef<(() => void) | null>(null)

  useEffect(() => {
    const canvas = target.current
    if (!canvas) {
      return
    }
    const context = canvas.getContext('2d')
    if (!context) {
      latest.current.onError?.({ message: 'Canvas 2D is unavailable' })
      return
    }
    const surface = { canvas, context }
    context.clearRect(0, 0, canvas.width, canvas.height)

    let disposed = false
    let animation = 0
    let close: (() => void) | undefined
    let visible = true
    let lastTick: number | undefined
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const resetClock = () => {
      lastTick = undefined
      invalidate.current?.()
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      resetClock()
    })
    const resize = new ResizeObserver(() => invalidate.current?.())
    visibility.observe(canvas)
    resize.observe(canvas)
    motion.addEventListener('change', resetClock)
    document.addEventListener('visibilitychange', resetClock)

    function fail(error: unknown) {
      if (disposed) {
        return
      }
      invalidate.current = null
      cancelAnimationFrame(animation)
      latest.current.onError?.({ message: error instanceof Error ? error.message : String(error) })
    }
    void (async () => {
      const scene = await acquireScene(props.source)
      if (disposed) {
        releaseScene(scene)
        // A metadata request may already have started before disposal.
        await scene.metadata
        return
      }
      close = () => releaseScene(scene)
      const composition = await scene.metadata
      if (disposed) {
        return
      }
      const duration = (composition.frames / composition.rate) * 1000
      let position = 0
      let previous = ''
      let rendering = false
      let loaded = false
      let completed = false
      let dirty = false

      function schedule() {
        if (disposed || animation || rendering || !visible || document.hidden) {
          return
        }
        animation = requestAnimationFrame(tick)
      }

      async function tick(now: number) {
        animation = 0
        dirty = false
        const current = latest.current
        const playing = (current.playing ?? current.autoPlay ?? true) &&
          current.progress === undefined && !motion.matches
        if (playing && loaded && lastTick !== undefined) {
          position += now - lastTick
        }
        lastTick = playing ? now : undefined
        if (current.loop && playing) {
          position %= duration
        } else {
          position = Math.min(position, duration)
        }

        const progress = current.progress
        const timeline = motion.matches ? 0 : progress !== undefined && Number.isFinite(progress)
          ? Math.max(0, Math.min(1, progress)) * duration
          : position
        const frame = Math.min(Math.ceil(composition.frames) - 1, Math.floor((timeline / duration) * composition.frames))
        const viewWidth = surface.canvas.clientWidth * devicePixelRatio
        const viewHeight = surface.canvas.clientHeight * devicePixelRatio
        if (!viewWidth || !viewHeight) {
          lastTick = undefined
          return
        }
        const fit = current.fit ?? 'contain'
        const fitScale = (fit === 'cover' ? Math.max : Math.min)(
          viewWidth / composition.width,
          viewHeight / composition.height,
        )
        const rawWidth = fit === 'fill' ? viewWidth : composition.width * fitScale
        const rawHeight = fit === 'fill' ? viewHeight : composition.height * fitScale
        const limit = Math.min(1, 1024 / Math.max(rawWidth, rawHeight))
        const width = Math.max(1, Math.round(rawWidth * limit))
        const height = Math.max(1, Math.round(rawHeight * limit))
        const key = `${frame}/${width}/${height}`
        if (key !== previous) {
          rendering = true
          try {
            const image = await renderFrame(scene, composition, frame, width, height)
            if (disposed) {
              return
            }
            if (surface.canvas.width !== width) {
              surface.canvas.width = width
            }
            if (surface.canvas.height !== height) {
              surface.canvas.height = height
            }
            surface.context.putImageData(image, 0, 0)
            previous = key
            if (!loaded) {
              loaded = true
              lastTick = undefined
              latest.current.onLoaded?.({ duration })
            }
          } catch (error) {
            fail(error)
            return
          } finally {
            rendering = false
          }
        }
        if (!dirty && playing && position >= duration && !completed) {
          completed = true
          latest.current.onEnded?.()
        }
        if (dirty || (playing && (current.loop || position < duration))) {
          schedule()
        }
      }

      invalidate.current = () => {
        dirty = true
        schedule()
      }
      schedule()
    })().catch(fail)

    return () => {
      disposed = true
      invalidate.current = null
      cancelAnimationFrame(animation)
      visibility.disconnect()
      resize.disconnect()
      motion.removeEventListener('change', resetClock)
      document.removeEventListener('visibilitychange', resetClock)
      close?.()
    }
  }, [props.source])

  useEffect(() => {
    invalidate.current?.()
  }, [props.autoPlay, props.playing, props.progress, props.fit, props.loop])

  <div className={props.className ? 'xplat-fast-lottie ' + props.className : 'xplat-fast-lottie'} style={props.style}>
    <canvas
      ref={target}
      role={props.accessibilityLabel ? 'img' : undefined}
      aria-label={props.accessibilityLabel}
      aria-hidden={!props.accessibilityLabel}
      style={{ objectFit: props.fit ?? 'contain' }}
    />
  </div>
}
