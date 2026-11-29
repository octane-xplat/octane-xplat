/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { AspectRatioProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { applyWebProps } from '../../internal/platform/platformProps.web'
import type { JSX } from 'octane/jsx-runtime'

/** AspectRatio — `width:100%` box sized by CSS `aspect-ratio` (inline so
 *  consumers can override; the `vx-aspectratio-fit-*` classes drive how the
 *  fill wrapper + media children cover/contain/center inside it). */
export function AspectRatio(props: AspectRatioProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const fit = props.fit ?? 'cover'
  const ellipse = props.shape === 'ellipse'

  const forwardedRef = useMemo(
    () =>
      refList((e: any) => {
        if (e) {
          applyEscapeProps(e, props)
          applyWebProps(e, props.web)
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <div
    id={props.id}
    ref={cornerSurface.withRef(forwardedRef)}
    className={[
      cornerSurface.className,
      'vx-aspectratio',
      `vx-aspectratio-fit-${fit}`,
      ellipse ? 'vx-aspectratio--ellipse' : undefined,
      props.className,
    ]}
    style={mergeStyle({ aspectRatio: props.ratio }, props.style)}
    data-vx-aspectratio-fit={fit}
    role={props.accessibilityRole}
    aria-label={props.accessibilityLabel}
    aria-hidden={props.accessible === false ? true : undefined}
    aria-description={props.accessibilityHint}
    aria-valuetext={props.accessibilityValue}
    aria-disabled={props.accessibilityState?.disabled}
    aria-selected={props.accessibilityState?.selected}
    aria-checked={props.accessibilityState?.checked}
    aria-live={props.accessibilityLiveRegion === 'none' ? 'off' : props.accessibilityLiveRegion}
  >
    <div className="vx-aspectratio-content">{props.children}</div>
  </div>
}
