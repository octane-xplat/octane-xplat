/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import { useMemo, useContext } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { FormLayoutProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { FormLayoutContext, FormLayoutProvider } from './form-layout-context'

/** FormLayout — vertical column / horizontal row / horizontal-labels
 *  column (each Field renders its own label row). The AppKit grid doesn't
 *  auto-assign columns, so 'horizontal' uses a wrapped row flow rather
 *  than equal-width columns. */
export function FormLayout(props: FormLayoutProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const parent = useContext(FormLayoutContext)
  const direction = props.direction ?? 'vertical'
  const defaultOptionality = props.defaultOptionality ?? parent.defaultOptionality
  const value = { direction, defaultOptionality }

  const forwardedRef = useMemo(
    () =>
      refList((v: any) => {
        if (v) {
          void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))
        }
      }, props.ref),
    [props.ref, props.ios, props.android, props.web],
  )

  <FormLayoutProvider value={value}>
    <masonview
      id={props.id}
      ref={cornerSurface.withRef(forwardedRef)}
      className={[cornerSurface.className, 'vx-formlayout', `vx-formlayout--${direction}`, props.className]}
      style={mergeStyle(
        {
          flexDirection: direction === 'horizontal' ? 'row' : 'column',
          flexWrap: direction === 'horizontal' ? 'wrap' : undefined,
          gap: 16,
        },
        mergeStyle({ display: 'flex' }, props.style),
      )}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityRole={props.accessibilityRole}
      accessibilityHint={props.accessibilityHint}
    >
      {props.children}
    </masonview>
  </FormLayoutProvider>
}
