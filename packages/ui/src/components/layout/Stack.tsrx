/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import { useContext, useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import { useInteractionHost } from '../../gestures/host.tsrx'
import { InteractionScopeContext, interactionScopeOutlet } from '../../gestures/context.tsrx'
import type { StackProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import {
  nativeAccessibilityRole,
  nativeAccessibilityState,
} from '../../internal/accessibility/native-accessibility'

import { resolveStackLayout } from './stack-layout'

/** Astryx flow Stack — a flex masonview in `direction`, `hAlign`/`vAlign`
 *  mapped to main/cross axes, spacing-step gap/padding (steps × 4 dips).
 *  Children that need to overlap belong in `Absolute` instead.
 *  `isScrollable` hosts the flow inside a ScrollView — NS layouts can't
 *  scroll their own overflow. */
export function Stack(props: StackProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners, Boolean(props.isScrollable))

  const scopes = useContext(InteractionScopeContext)
  const bindInput = useInteractionHost({ ...props, viewport: Boolean(props.isScrollable) })
  const layout = resolveStackLayout(props)
  const sizingStyle = {
    ...(props.width != null ? { width: props.width } : {}),
    ...(props.height != null ? { height: props.height } : {}),
    ...(props.maxWidth != null ? { maxWidth: props.maxWidth } : {}),
    ...(props.minHeight != null ? { minHeight: props.minHeight } : {}),
    ...(layout.paddingTop !== undefined ? { paddingTop: layout.paddingTop } : {}),
    ...(layout.paddingBottom !== undefined ? { paddingBottom: layout.paddingBottom } : {}),
    // Logical inline edges map to physical left/right (LTR).
    ...(layout.paddingInlineStart !== undefined ? { paddingLeft: layout.paddingInlineStart } : {}),
    ...(layout.paddingInlineEnd !== undefined ? { paddingRight: layout.paddingInlineEnd } : {}),
  }

  const forwardedRef = useMemo(
    () =>
      refList(
        (v: any) => {
          if (v) {
            void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
          }
        },
        bindInput,
        props.ref,
      ),
    [bindInput, props.ref, props.ios, props.android, props.web],
  )

  @if (layout.scrollable) {
    <scrollview
      id={props.id}
      testID={props.testID ?? ''}
      ref={cornerSurface.withRef(forwardedRef)}
      className={[cornerSurface.className, 'vx-stack', 'vx-stack--scroll', props.className]}
      style={{ ...sizingStyle, ...styleRecord(props.style) }}
      orientation={layout.flexDirection === 'row' ? 'horizontal' : 'vertical'}
      accessible={props.accessible}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityRole={nativeAccessibilityRole(props.accessibilityRole)}
      accessibilityHint={props.accessibilityHint}
      accessibilityValue={props.accessibilityValue}
      accessibilityState={nativeAccessibilityState(props.accessibilityState)}
      accessibilityLiveRegion={props.accessibilityLiveRegion}
    >
      <masonview
        style={mergeStyle(
          {
            flexDirection: layout.flexDirection,
            justifyContent: layout.justifyContent,
            alignItems: layout.alignItems,
            flexWrap: layout.flexWrap,
            gap: layout.gap,
          },
          { display: 'flex' },
        )}
      >
        {interactionScopeOutlet(scopes, props.interactionScope, props.children)}
      </masonview>
    </scrollview>
  } @else {
    <masonview
      id={props.id}
      testID={props.testID ?? ''}
      ref={cornerSurface.withRef(forwardedRef)}
      className={[cornerSurface.className, 'vx-stack', props.className]}
      style={mergeStyle(
        {
          flexDirection: layout.flexDirection,
          justifyContent: layout.justifyContent,
          alignItems: layout.alignItems,
          flexWrap: layout.flexWrap,
          gap: layout.gap,
        },
        mergeStyle({ display: 'flex' }, { ...sizingStyle, ...styleRecord(props.style) }),
      )}
      accessible={props.accessible}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityRole={nativeAccessibilityRole(props.accessibilityRole)}
      accessibilityHint={props.accessibilityHint}
      accessibilityValue={props.accessibilityValue}
      accessibilityState={nativeAccessibilityState(props.accessibilityState)}
      accessibilityLiveRegion={props.accessibilityLiveRegion}
    >
      {interactionScopeOutlet(scopes, props.interactionScope, props.children)}
    </masonview>
  }
}
