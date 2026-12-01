/** @jsxImportSource @octane-xplat/jsx/dom */
import './SmoothCorners.css'
import { validateSurfaceProps } from './validation.ts'
import type { JSX } from 'octane/jsx-runtime'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'octane'
import { outerLayoutProps, paintedStyle } from './layout-child.web'
import { smoothPathD } from './path'
import { clipsChildren, contentLayout, contentPaintReset, surfaceLayout } from './surface'
import type { SmoothCornersProps } from './props'

/** Clip the painted surface independently; clip descendants only for hidden overflow. */
export function SmoothCorners(props: SmoothCornersProps): JSX.Element @{
  validateSurfaceProps(props, 'web')

  const shadowId = useId()
  const ref = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0, clip: false })

  const update = () => {
    const el = ref.current

    if (!el) {
      return
    }

    // Layout dimensions exclude transforms, so scale does not change the curve twice.
    const w = el.offsetWidth
    const h = el.offsetHeight
    const style = getComputedStyle(el)
    const clip = clipsChildren(style.overflowX, style.overflowY)

    setBox((prev) => (prev.w === w && prev.h === h && prev.clip === clip ? prev : { w, h, clip }))
  }

  useLayoutEffect(() => {
    const el = ref.current

    if (!el) {
      return
    }

    let pending: number | undefined
    const scheduleUpdate = () => {
      if (pending !== undefined) {
        return
      }

      pending = window.requestAnimationFrame(() => {
        pending = undefined
        update()
      })
    }

    const resize = new ResizeObserver(scheduleUpdate)

    resize.observe(el)

    // Ancestor classes can change the selected overflow rule as well.
    const mutations = new MutationObserver(scheduleUpdate)

    for (let node: Element | null = el; node; node = node.parentElement) {
      mutations.observe(node, { attributes: true, attributeFilter: ['class', 'style'] })
    }

    window.addEventListener('resize', scheduleUpdate)
    return () => {
      resize.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', scheduleUpdate)
      if (pending !== undefined) {
        window.cancelAnimationFrame(pending)
      }
    }
  }, [])

  useLayoutEffect(update, null)

  const d = useMemo(() => smoothPathD(box.w, box.h, props.corners), [box.w, box.h, props.corners])
  const path = box.w > 0 && box.h > 0 ? `path("${d}")` : undefined
  const shadow = props.shadow
  const spread = shadow?.spread ?? 0
  const shadowPadding = Math.max(
    1,
    (shadow?.blur ?? 0) * 4 +
      Math.abs(spread) +
      Math.abs(shadow?.offsetX ?? 0) +
      Math.abs(shadow?.offsetY ?? 0),
  )

  return (
    <div
      className={['vx-smooth-corners-frame', props.className]}
      style={{
        display: 'grid',
        // The caller's grid tracks belong to the content host.
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateRows: 'auto',
        gridTemplateAreas: 'none',
        position: 'relative',
        ...contentPaintReset,
        padding: 0,
        overflow: 'visible',
        ...outerLayoutProps(props).style,
      }}
    >
      {shadow && box.w > 0 && box.h > 0 && (
        <svg
          aria-hidden="true"
          style={{ ...surfaceLayout, pointerEvents: 'none', overflow: 'visible' }}
        >
          <defs>
            <filter
              id={shadowId}
              filterUnits="userSpaceOnUse"
              x={-shadowPadding}
              y={-shadowPadding}
              width={box.w + shadowPadding * 2}
              height={box.h + shadowPadding * 2}
            >
              <feGaussianBlur in="SourceAlpha" stdDeviation={shadow.blur ?? 0} />
              <feOffset dx={shadow.offsetX ?? 0} dy={shadow.offsetY ?? 0} result="offset" />
              <feFlood
                floodColor={shadow.color ?? '#000000'}
                floodOpacity={shadow.opacity ?? 0.35}
              />
              <feComposite in2="offset" operator="in" />
            </filter>
          </defs>
          <path
            d={smoothPathD(
              Math.max(0, box.w + spread * 2),
              Math.max(0, box.h + spread * 2),
              props.corners,
            )}
            transform={`translate(${-spread} ${-spread})`}
            filter={`url(#${shadowId})`}
          />
        </svg>
      )}
      <div
        ref={ref}
        id={props.id}
        className={['vx-smooth-corners', props.className]}
        style={{
          ...paintedStyle(props.style),
          ...contentPaintReset,
          ...contentLayout,
          clipPath: box.clip ? path : undefined,
        }}
      >
        <div aria-hidden="true" style={{ ...surfaceLayout, pointerEvents: 'none' }}>
          <div
            className={props.className}
            style={{
              ...paintedStyle(props.style),
              ...surfaceLayout,
              boxSizing: 'border-box',
              clipPath: path,
            }}
          >
            {props.border && box.w > 0 && (
              <svg
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                viewBox={`0 0 ${box.w} ${box.h}`}
                preserveAspectRatio="none"
              >
                <path
                  d={d}
                  fill="none"
                  stroke={props.border.color}
                  strokeWidth={props.border.width * 2}
                />
              </svg>
            )}
          </div>
        </div>
        {props.children}
      </div>
    </div>
  )
}
