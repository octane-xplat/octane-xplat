/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { NSScrollView } from '@octane-xplat/platform/macos'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useCallback, useImperativeHandle, useMemo, useRef, useState } from 'octane'
import type { ScrollAxis, ScrollableAreaHandle, ScrollableAreaProps } from '../../props'
import { layoutChildProps } from './layout-child'
import { spacingStep } from './spacing'
import { useDirection } from '../../internal/platform/internationalization'
import {
  scrollableAreaMetrics,
  scrollableAreaNativeView,
  type ScrollableAreaHost,
} from './scrollable-area-metrics.macos'
import { convertAppKitInlineOffset } from './scrollable-area-logical.macos'
import { scrollableAreaOffset } from './scrollable-area-offset.macos'
import { scrollViewportAxisMetrics } from './scroll-viewport-metrics'
import { useScrollableArea } from './use-scrollable-area.macos.tsrx'

function scrollableAreaHandle(
  viewport: { current: NSScrollView | null },
  direction: () => 'ltr' | 'rtl',
  getAxis: () => ScrollAxis,
): ScrollableAreaHandle {
  return {
    getScrollMetrics() {
      const axis = getAxis()
      const view = viewport.current
      const metrics = scrollableAreaMetrics(view)
      const clip = view?.contentView?.bounds.size
      const document = view?.documentView?.frame.size
      return {
        block:
          axis !== 'inline'
            ? scrollViewportAxisMetrics(metrics.y, clip?.height, document?.height)
            : null,
        inline:
          axis !== 'block'
            ? scrollViewportAxisMetrics(
                convertAppKitInlineOffset(metrics.x, metrics.maxX, direction()),
                clip?.width,
                document?.width,
              )
            : null,
      }
    },
    scrollToOffset: (offset, options) => {
      const inline = Number.isFinite(offset.inline)
        ? convertAppKitInlineOffset(
            offset.inline!,
            scrollableAreaMetrics(viewport.current).maxX,
            direction(),
          )
        : offset.inline

      scrollableAreaOffset(viewport.current, { ...offset, inline }, options?.animated === true)
    },
    get native() {
      // The owning public ref is delivered only for a mounted viewport.
      return viewport.current!
    },
  }
}

/** AppKit viewport. Pull-to-refresh remains unsupported; apps own a refresh
 * action outside the scrolling content. */
export function ScrollableArea(props: ScrollableAreaProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners, true)

  const area = useScrollableArea({ axis: props.axis })
  const direction = useDirection(),
    liveDirection = useRef(direction)

  liveDirection.current = direction
  const liveAxis = useRef(props.axis ?? 'block')
  liveAxis.current = props.axis ?? 'block'

  const rtl = direction === 'rtl'
  const [contentWidth, setContentWidth] = useState<number | undefined>(undefined)
  const padding = spacingStep(props.padding)

  const viewport = useRef<NSScrollView | null>(null)
  const bindViewport = useCallback((view: ScrollableAreaHost | null) => {
    viewport.current = scrollableAreaNativeView(view)
  }, [])
  const handle = useMemo(
    () =>
      scrollableAreaHandle(
        viewport,
        () => liveDirection.current,
        () => liveAxis.current,
      ),
    [],
  )

  useImperativeHandle(props.ref, () => handle, [props.ref])

  const measureViewport = useCallback(() => {
    const width = Number(viewport.current?.contentView?.bounds?.size?.width ?? 0)

    if (width > 0) {
      setContentWidth(width)
    }
  }, [])

  const viewportProps = area.getViewportProps({
    ref: bindViewport,
    onLayoutChanged: measureViewport,
  })
  const contentProps = area.getContentProps()

  <scrollview
    ref={cornerSurface.withRef(viewportProps.ref)}
    onScroll={viewportProps.onScroll}
    onLayoutChanged={viewportProps.onLayoutChanged}
    orientation={viewportProps.orientation}
    {...layoutChildProps(
      props,
      mergeStyle(
        {
          width: props.width,
          height: props.height,
          maxWidth: props.maxWidth,
          minHeight: props.minHeight,
        },
        props.style,
      ),
    )}
    id={props.id}
    testID={props.testID}
    className={[cornerSurface.className, 'vx-scrollable', props.className]}
    accessible={props.accessible}
    accessibilityLabel={props.accessibilityLabel ?? props.label}
    accessibilityHint={props.accessibilityHint}
    accessibilityValue={props.accessibilityValue}
  >
    <masonview
      ref={contentProps.ref}
      onLayoutChanged={contentProps.onLayoutChanged}
      className={['vx-scrollable-content', contentProps.className]}
      style={{
        // AppKit's auto-sized document root can shrink-wrap block children.
        // The viewport owns the cross-axis budget; callers need no width repair.
        width: props.axis !== 'inline' && props.axis !== 'both' ? contentWidth : undefined,
        paddingTop:
          spacingStep(props.paddingBlockStart) ?? spacingStep(props.paddingBlock) ?? padding ?? 0,
        paddingBottom:
          spacingStep(props.paddingBlockEnd) ?? spacingStep(props.paddingBlock) ?? padding ?? 0,
        paddingLeft:
          spacingStep(rtl ? props.paddingInlineEnd : props.paddingInlineStart) ??
          spacingStep(props.paddingInline) ??
          padding ??
          0,
        paddingRight:
          spacingStep(rtl ? props.paddingInlineStart : props.paddingInlineEnd) ??
          spacingStep(props.paddingInline) ??
          padding ??
          0,
      }}
    >
      {props.children}
    </masonview>
  </scrollview>
}
