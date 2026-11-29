/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import 'octane/signals'
import { mergeStyle, styleRecord } from '../../internal/layout/style-merge'
import { useMemo } from 'octane'
import { refList } from '../../internal/accessibility/ref-list'
import type { AspectRatioProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { useMeasure$ } from './useMeasure.macos.tsrx'

/** AspectRatio — derives `height = measured width / ratio` like the
 *  NativeScript leaf. `contain`/`center` center the child; media-level
 *  letterboxing belongs to the child's own sizing. */
export function AspectRatio(props: AspectRatioProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  const { ref, bounds$ } = useMeasure$()
  const bounds = bounds$.get()
  const fit = props.fit ?? 'cover'
  const ellipse = props.shape === 'ellipse'
  const derivedHeight = bounds != null && bounds.width > 0 ? bounds.width / props.ratio : undefined

  const hostRef = useMemo(
    () => refList((view: any) => void (prepareUIHost(view), applyEscapeProps(view, props), applyUIHostModifiers(view, props)), ref, props.ref),
    [ref, props.ref, props.ios, props.android, props.web],
  )

  <masonview
    id={props.id}
    ref={cornerSurface.withRef(hostRef)}
    className={[
      cornerSurface.className,
      'vx-aspectratio',
      `vx-aspectratio-fit-${fit}`,
      ellipse && 'vx-aspectratio--ellipse',
      props.className,
    ]}
    style={mergeStyle(
      { display: 'flex' },
      {
        width: '100%',
        ...(derivedHeight !== undefined ? { height: derivedHeight } : {}),
        ...(ellipse ? { borderRadius: '50%' } : {}),
        ...styleRecord(props.style),
      },
    )}
    accessibilityLabel={props.accessibilityLabel}
    accessibilityRole={props.accessibilityRole}
    accessibilityHint={props.accessibilityHint}
  >
    <masonview
      className="vx-aspectratio-content"
      style={mergeStyle(
        {
          justifyContent: fit !== 'cover' ? 'center' : undefined,
          alignItems: fit !== 'cover' ? 'center' : undefined,
        },
        mergeStyle({ display: 'flex' }, { flexGrow: 1 }),
      )}
    >
      {props.children}
    </masonview>
  </masonview>
}
