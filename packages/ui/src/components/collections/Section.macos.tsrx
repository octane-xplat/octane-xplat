/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { styleRecord } from '../../internal/layout/style-merge'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { SectionProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { spacingPx } from '../layout/stack-layout'

/** Section — banded container with surface/transparent/muted background.
 *  Single wrapper on AppKit (the web leaf's container-padding escape is a
 *  CSS-var mechanism with no AppKit analog). */
export function Section(props: SectionProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const variant = props.variant ?? 'section'
  const dividers = new Set(props.dividers ?? [])
  const padding = spacingPx(props.padding) ?? 16

  const forwardedRef = useMemo(
    () =>
      refList((v: any) => {
        if (v) {
          void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <masonview
    id={props.id}
    ref={cornerSurface.withRef(forwardedRef)}
    className={[
      cornerSurface.className,
      'vx-section',
      `vx-section--${variant}`,
      dividers.has('top') && 'vx-section--divider-top',
      dividers.has('bottom') && 'vx-section--divider-bottom',
      dividers.has('start') && 'vx-section--divider-start',
      dividers.has('end') && 'vx-section--divider-end',
      props.className,
    ]}
    style={{
      paddingLeft: spacingPx(props.paddingInlineStart ?? props.paddingInline) ?? padding,
      paddingRight: spacingPx(props.paddingInlineEnd ?? props.paddingInline) ?? padding,
      paddingTop: spacingPx(props.paddingBlockStart ?? props.paddingBlock) ?? padding,
      paddingBottom: spacingPx(props.paddingBlockEnd ?? props.paddingBlock) ?? padding,
      ...(props.width != null ? { width: props.width } : {}),
      ...(props.height != null ? { height: props.height } : {}),
      ...(props.maxWidth != null ? { maxWidth: props.maxWidth } : {}),
      ...(props.minHeight != null ? { minHeight: props.minHeight } : {}),
      ...styleRecord(props.style),
    }}
    accessibilityLabel={props.accessibilityLabel}
    accessibilityRole={props.accessibilityRole}
    accessibilityHint={props.accessibilityHint}
  >
    {props.children}
  </masonview>
}
