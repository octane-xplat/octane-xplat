/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { useInteractionHost } from '../../gestures/host.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMemo, useEffect, useImperativeHandle, useRef } from 'octane'
import { mergedRef } from '../../internal/accessibility/ref-list'
import type { ScrollAxis, ScrollableAreaHandle, ScrollableAreaProps } from '../../props'
import type { RefreshConfig, RefreshController } from './refresh'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import {
  nativeAccessibilityRole,
  nativeAccessibilityState,
} from '../../internal/accessibility/native-accessibility'

import { layoutChildProps } from './layout-child'
import { ActivityIndicator } from '../feedback/ActivityIndicator.tsrx'
import { REFRESH_HEADER_HEIGHT } from './refresh-metrics'
import { createPullToRefresh } from './refresh'
import { spacingStep } from './spacing'
import { scrollableAreaOffset } from './scrollable-area-offset'
import { scrollViewportAxisMetrics } from './scroll-viewport-metrics'

function viewportStyle(props: ScrollableAreaProps) {
  return mergeStyle(
    {
      width: props.width,
      height: props.height,
      maxWidth: props.maxWidth,
      minHeight: props.minHeight,
    },
    props.style,
  )
}

/** Native padding — logical start/end map to left/right (NativeScript has
 *  no logical properties; RTL mirroring is the app's escape-hatch job). */
function contentPadding(props: ScrollableAreaProps) {
  const p = spacingStep(props.padding)
  const style: Record<string, any> = {}

  style.paddingTop =
    spacingStep(props.paddingBlockStart) ?? spacingStep(props.paddingBlock) ?? p ?? 0

  style.paddingBottom =
    spacingStep(props.paddingBlockEnd) ?? spacingStep(props.paddingBlock) ?? p ?? 0

  style.paddingLeft =
    spacingStep(props.paddingInlineStart) ?? spacingStep(props.paddingInline) ?? p ?? 0

  style.paddingRight =
    spacingStep(props.paddingInlineEnd) ?? spacingStep(props.paddingInline) ?? p ?? 0

  return style
}

/** Portable handle over the Mason scroll viewport. `blockScroller` is the
 *  outer viewport; `inlineScroller` is the nested horizontal
 *  scroller an `axis: 'both'` area mounts — absent otherwise, in which case
 *  the inline offset targets the viewport itself. */
function scrollableAreaHandle(
  blockScroller: { current: any },
  getAxis: () => ScrollAxis,
  inlineScroller?: { current: any },
): ScrollableAreaHandle {
  return {
    getScrollMetrics() {
      const axis = getAxis()
      const block = blockScroller.current
      const inline = axis === 'both' ? inlineScroller?.current : block
      return {
        block:
          axis !== 'inline'
            ? scrollViewportAxisMetrics(block?.scrollTop, block?.clientHeight, block?.scrollHeight)
            : null,
        inline:
          axis !== 'block'
            ? scrollViewportAxisMetrics(
                inline?.scrollLeft,
                inline?.clientWidth,
                inline?.scrollWidth,
              )
            : null,
      }
    },
    scrollToOffset: (offset, options) => {
      const animated = options?.animated === true
      const target = inlineScroller?.current

      if (target) {
        scrollableAreaOffset(blockScroller.current, { block: offset.block }, animated)
        scrollableAreaOffset(target, { inline: offset.inline }, animated)
      } else {
        scrollableAreaOffset(blockScroller.current, offset, animated)
      }
    },
    get native() {
      return blockScroller.current
    },
  }
}

const a11y = (props: ScrollableAreaProps) => ({
  accessible: props.accessible,
  // `label` is the Astryx contract; `accessibilityLabel` still wins when
  // both are given.
  accessibilityLabel: props.accessibilityLabel ?? props.label,
  accessibilityRole: nativeAccessibilityRole(props.accessibilityRole),
  accessibilityHint: props.accessibilityHint,
  accessibilityValue: props.accessibilityValue,
  accessibilityState: nativeAccessibilityState(props.accessibilityState),
  accessibilityLiveRegion: props.accessibilityLiveRegion,
})

/** Pull-enabled variant — the grid wrapper hosts the scroller plus the
 *  self-drawn indicator strip; refresh.ts owns the gesture. Only the
 *  block axis pulls. */
function ScrollableAreaRefreshable(props: ScrollableAreaProps) @{
  const cornerSurface = useCornerSurface(props.corners)

  const bindInput = useInteractionHost({ viewport: true })
  const cfg = useRef<RefreshConfig>({})

  cfg.current = {
    onRefresh: props.onRefresh,
    refreshing: props.refreshing,
    threshold: props.refreshThreshold,
  }

  const ctl = useRef<RefreshController | null>(null)
  const scroller = useRef<any>(null)
  const indicator = useRef<any>(null)

  useEffect(() => {
    if (!scroller.current || !indicator.current) {
      return
    }

    ctl.current = createPullToRefresh({
      scroller: scroller.current,
      indicator: indicator.current,
      isAtTop: () => scroller.current?.scrollTop <= 0,
      cfg,
    })

    return () => {
      ctl.current?.detach()
      ctl.current = null
    }
  }, [])

  useEffect(() => {
    ctl.current?.sync()
  }, [props.refreshing])

  const handle = useMemo(() => scrollableAreaHandle(scroller, () => 'block'), [])

  useImperativeHandle(props.ref, () => handle, [props.ref])

  const forwardedRef = useMemo(
    () =>
      mergedRef((v: any) => {
        scroller.current = v
        bindInput(v)
        void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
      }),
    [bindInput, props.ios, props.android, props.web],
  )

  <masonview
    ref={cornerSurface.withRef((v: any) => {
      if (v?.ios) {
        v.ios.clipsToBounds = true
      }
    })}
    {...layoutChildProps(props, mergeStyle({ display: 'grid' }, viewportStyle(props)))}
    className={[cornerSurface.className, 'vx-refresh-wrap', props.className]}
  >
    <scrollview
      ref={forwardedRef}
      id={props.id}
      testID={props.testID ?? ''}
      className="vx-scrollable"
      orientation="vertical"
      {...a11y(props)}
    >
      <masonview className="vx-scrollable-content" style={contentPadding(props)}>
        {props.children}
      </masonview>
    </scrollview>
    <masonview
      ref={(v: any) => {
        indicator.current = v
      }}
      className="vx-refresh"
      style={mergeStyle(
        { display: 'flex' },
        { alignSelf: 'start', translateY: -REFRESH_HEADER_HEIGHT },
      )}
    >
      <ActivityIndicator />
    </masonview>
  </masonview>
}

/** Scroll viewport (Astryx `ScrollableArea`). NativeScript's ScrollView
 *  hosts exactly one child, so children wrap in a content masonview —
 *  the padding + content box lives there. `axis: 'both'` nests a
 *  horizontal scroller inside the vertical one (NS has no two-axis
 *  ScrollView). `overscroll`/`stickyContainment`/`isFullBleed` are web
 *  semantics and inert here; `role` has no native equivalent. */
export function ScrollableArea(props: ScrollableAreaProps): unknown @{
  const axis = props.axis ?? 'block'

  @if (axis === 'block' && (props.onRefresh != null || props.refreshing != null)) {
    <ScrollableAreaRefreshable {...props} />
  } @else {
    <ScrollableAreaCore {...props} />
  }
}

function ScrollableAreaCore(props: ScrollableAreaProps) @{
  const cornerSurface = useCornerSurface(props.corners, true)

  const bindInput = useInteractionHost({ viewport: true })
  const bindInlineInput = useInteractionHost({ viewport: true })
  const axis = props.axis ?? 'block'
  const liveAxis = useRef(axis)
  liveAxis.current = axis
  const horizontal = axis === 'inline'
  const both = axis === 'both'

  const scroller = useRef<any>(null)
  const inlineScroller = useRef<any>(null)
  const handle = useMemo(
    () => scrollableAreaHandle(scroller, () => liveAxis.current, inlineScroller),
    [],
  )

  useImperativeHandle(props.ref, () => handle, [props.ref])

  const forwardedRef = useMemo(
    () =>
      mergedRef((v: any) => {
        scroller.current = v
        bindInput(v)
        void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
      }),
    [bindInput, props.ios, props.android, props.web],
  )

  <scrollview
    ref={cornerSurface.withRef(forwardedRef)}
    id={props.id}
    testID={props.testID ?? ''}
    {...layoutChildProps(props, viewportStyle(props))}
    className={[cornerSurface.className, 'vx-scrollable', props.className]}
    orientation={both ? 'vertical' : horizontal ? 'horizontal' : 'vertical'}
    {...a11y(props)}
  >
    {both ? (
      <scrollview
        ref={(v: any) => {
          inlineScroller.current = v
          bindInlineInput(v)
        }}
        orientation="horizontal"
      >
        <masonview className="vx-scrollable-content" style={contentPadding(props)}>
          {props.children}
        </masonview>
      </scrollview>
    ) : (
      <masonview className="vx-scrollable-content" style={contentPadding(props)}>
        {props.children}
      </masonview>
    )}
  </scrollview>
}
