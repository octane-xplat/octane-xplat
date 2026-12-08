/** @jsxImportSource @octane-xplat/jsx/dom */
import { ScrollableArea } from '@octane-xplat/ui'
import type { ScrollableAreaHandle } from '@octane-xplat/ui'
import { useEffect, useMemo, useState } from 'octane'
import type { JSX } from 'octane/jsx-runtime'
import type { ScrollAreaProps, ScrollbarsProps } from './props.ts'
import { createElementScrollbarTarget } from './target.web.ts'
import { attachScrollbars } from './overlay.web.ts'
import './scrollbars.css'

export function Scrollbars(props: ScrollbarsProps): null {
  const { target, label, visibility, trackClassName, thumbClassName } = props
  useEffect(() => {
    if (target) {
      return attachScrollbars(target, label, { visibility, trackClassName, thumbClassName })
    }
  }, [target, label, visibility, trackClassName, thumbClassName])
  return null
}

export function ScrollArea(props: ScrollAreaProps): JSX.Element {
  const { visibility, trackClassName, thumbClassName, label, ref, children, ...area } = props
  const [handle, setHandle] = useState<ScrollableAreaHandle | null>(null)
  const [content, setContent] = useState<HTMLDivElement | null>(null)
  const bind = useMemo(() => [setHandle, ref], [ref])
  const axis = area.axis ?? 'block'
  const target = useMemo(() => {
    const viewport = handle?.native
    if (
      !handle ||
      !content ||
      typeof HTMLElement === 'undefined' ||
      !(viewport instanceof HTMLElement)
    ) {
      return null
    }

    const target = createElementScrollbarTarget(viewport, { axis, content })
    return { ...target, getMetrics: handle.getScrollMetrics }
  }, [handle, axis, content])

  return (
    <>
      <ScrollableArea {...area} label={label} ref={bind}>
        <div ref={setContent} className="xplat-scrollbar-content" data-axis={axis}>
          {children}
        </div>
      </ScrollableArea>
      <Scrollbars
        target={target}
        label={label}
        visibility={visibility}
        trackClassName={trackClassName}
        thumbClassName={thumbClassName}
      />
    </>
  )
}
