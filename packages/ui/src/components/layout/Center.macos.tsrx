/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { CenterProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { spacingPx } from './stack-layout'

/** Center — row-direction flex centering on main/cross/both axes.
 *  `isInline` is inert on AppKit (containers are always block-level). */
export function Center(props: CenterProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const axis = props.axis ?? 'both'
  const pad = spacingPx(props.padding)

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
    className={[cornerSurface.className, 'vx-center', props.className]}
    style={mergeStyle(
      {
        flexDirection: 'row',
        justifyContent: axis !== 'vertical' ? 'center' : undefined,
        alignItems: axis !== 'horizontal' ? 'center' : undefined,
      },
      mergeStyle(
        { display: 'flex' },
        {
          ...((spacingPx(props.paddingInlineStart ?? props.paddingInline) ?? pad) !== undefined
            ? { paddingLeft: spacingPx(props.paddingInlineStart ?? props.paddingInline) ?? pad }
            : {}),
          ...((spacingPx(props.paddingInlineEnd ?? props.paddingInline) ?? pad) !== undefined
            ? { paddingRight: spacingPx(props.paddingInlineEnd ?? props.paddingInline) ?? pad }
            : {}),
          ...((spacingPx(props.paddingBlockStart ?? props.paddingBlock) ?? pad) !== undefined
            ? { paddingTop: spacingPx(props.paddingBlockStart ?? props.paddingBlock) ?? pad }
            : {}),
          ...((spacingPx(props.paddingBlockEnd ?? props.paddingBlock) ?? pad) !== undefined
            ? { paddingBottom: spacingPx(props.paddingBlockEnd ?? props.paddingBlock) ?? pad }
            : {}),
          ...(props.width != null ? { width: props.width } : {}),
          ...(props.height != null ? { height: props.height } : {}),
          ...(props.maxWidth != null ? { maxWidth: props.maxWidth } : {}),
          ...(props.minHeight != null ? { minHeight: props.minHeight } : {}),
          ...styleRecord(props.style),
        },
      ),
    )}
    accessibilityLabel={props.accessibilityLabel}
    accessibilityRole={props.accessibilityRole}
    accessibilityHint={props.accessibilityHint}
  >
    {props.children}
  </masonview>
}
