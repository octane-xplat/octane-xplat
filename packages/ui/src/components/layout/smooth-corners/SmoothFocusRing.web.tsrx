/** @jsxImportSource @octane-xplat/jsx/dom */
import { useId, useLayoutEffect, useRef } from 'octane'
import type { JSX } from 'octane/jsx-runtime'

export function SmoothFocusRing(props: { path: string; width: number; height: number }): JSX.Element @{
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
