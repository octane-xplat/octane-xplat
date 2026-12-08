/** @jsxImportSource @octane-xplat/jsx/dom */
import './SmoothCorners.css'
import './smooth-focus-ring.web.css'
import { validateSurfaceProps } from './validation.ts'
import type { JSX } from 'octane/jsx-runtime'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'octane'
import { outerLayoutProps, paintedStyle } from './layout-child.web'
import { smoothPathD } from './path'
import { observeCornerBox } from './measure.web'
import { clipsChildren, contentLayout, contentPaintReset, surfaceLayout } from './surface'
import type { SmoothCornersProps } from './props'

/** Clip the painted surface independently; clip descendants only for hidden overflow. */
export function SmoothCorners(props: SmoothCornersProps): JSX.Element @{
  validateSurfaceProps(props, 'web')

  const shadowId = useId()
  const [focusWithin, setFocusWithin] = useState(false)
  const focusRing = props.web?.focusRing === true
  const ref = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0, clip: false })

  useLayoutEffect(() => {
    setFocusWithin(focusRing && Boolean(ref.current?.querySelector(':scope > :focus')))
  }, [focusRing])

  useLayoutEffect(() => {
    const content = ref.current
    const view = content?.ownerDocument.defaultView
    if (!focusRing || !focusWithin || !content || !view) {
      return
    }

    // Removing a focused child can skip its blur event.
    const observer = new view.MutationObserver(() => {
      if (!content.querySelector(':scope > :focus')) {
        setFocusWithin(false)
      }
    })
    observer.observe(content, { childList: true })
    return () => observer.disconnect()
  }, [focusRing, focusWithin])

  const read = () => {
    const el = ref.current

    if (!el) {
      return
    }

    // Layout dimensions exclude transforms, so scale does not change the curve twice.
    const w = el.offsetWidth
    const h = el.offsetHeight
    const style = getComputedStyle(el)
    const clip = clipsChildren(style.overflowX, style.overflowY)

    return () => {
      setBox((prev) => (prev.w === w && prev.h === h && prev.clip === clip ? prev : { w, h, clip }))
    }
  }

  useLayoutEffect(() => {
    const el = ref.current
    return el ? observeCornerBox(el, read, true) : undefined
  }, [])

  useLayoutEffect(() => {
    read()?.()
  }, null)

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
        onFocus={focusRing ? (event) => {
          setFocusWithin(event.target instanceof Element && event.target.parentElement === ref.current)
        } : undefined}
        onBlur={focusRing ? () => setFocusWithin(false) : undefined}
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
      @if (focusRing && focusWithin && box.w > 0 && box.h > 0) {
        <SmoothFocusRing path={d} width={box.w} height={box.h} />
      }
    </div>
  )
}

function SmoothFocusRing(props: { path: string; width: number; height: number }): JSX.Element @{
  const id = useId()
  const outside = id + '-outside'
  const inside = id + '-inside'
  const { width, height, path } = props
  const mask = useRef<SVGMaskElement | null>(null)
  const maskExtent = useRef<SVGRectElement | null>(null)

  useLayoutEffect(() => {
    const region = mask.current
    const extent = maskExtent.current
    const view = extent?.ownerDocument.defaultView
    if (!region || !extent || !view || typeof extent.getBBox !== 'function') {
      return
    }

    // SVG mask bounds come from attributes in some engines. Observe the
    // CSS-sized paint rectangle so live token changes reach those attributes.
    // The measuring rectangle lives outside <defs> for Firefox.
    const syncExtent = () => {
      const { x, y, width, height } = extent.getBBox()
      if (width > 0 && height > 0) {
        region.setAttribute('x', String(x))
        region.setAttribute('y', String(y))
        region.setAttribute('width', String(width))
        region.setAttribute('height', String(height))
      }
    }
    syncExtent()
    if (typeof view.ResizeObserver !== 'function') {
      return
    }

    const observer = new view.ResizeObserver(syncExtent)
    observer.observe(extent)
    return () => observer.disconnect()
  }, [])

  <svg
    aria-hidden="true"
    className="vx-smooth-focus-ring"
    width={width}
    height={height}
    viewBox={`0 0 ${width} ${height}`}
  >
    <rect ref={maskExtent} className="vx-smooth-focus-ring__bounds" fill="none" />
    <defs>
      <mask id={outside} ref={mask} maskUnits="userSpaceOnUse">
        <rect className="vx-smooth-focus-ring__bounds" fill="white" />
        <path d={path} className="vx-smooth-focus-ring__outer-cutout" fill="black" stroke="black" />
      </mask>
      <mask id={inside} maskUnits="userSpaceOnUse" x={0} y={0} {width} {height}>
        <path d={path} fill="white" />
        <path d={path} className="vx-smooth-focus-ring__inner-cutout" fill="none" stroke="black" />
      </mask>
    </defs>
    <path d={path} className="vx-smooth-focus-ring__outer-stroke" mask={`url(#${outside})`} />
    <path d={path} className="vx-smooth-focus-ring__inner-stroke" mask={`url(#${inside})`} />
  </svg>
}
