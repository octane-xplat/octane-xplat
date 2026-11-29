/** @jsxImportSource @octane-xplat/jsx/dom */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import type { JSX } from 'octane/jsx-runtime'
import { useContext } from 'octane'
import { styleRecord } from '../../internal/layout/style-merge'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import type { SafeAreaProps } from '../../props'
import { useSafeAreaInsets } from './safeAreaInsets.web.tsrx'
import {
  ConsumedInsetsContext,
  ConsumedInsetsProvider,
  consumeInsets,
  resolveSafeAreaEdges,
} from './inset-consumption'

export function SafeArea(props: SafeAreaProps): JSX.Element @{
  const cornerSurface = useCornerSurface(props.corners)

  const measured = useSafeAreaInsets()
  const ancestor = useContext(ConsumedInsetsContext)
  const edges = resolveSafeAreaEdges(props.edges, props.ignoreSafeArea)
  const { applied, provided } = consumeInsets(measured, ancestor, edges)

  <div
    id={props.id}
    ref={cornerSurface.withRef((node: any) => applyEscapeProps(node, props))}
    className={[cornerSurface.className, 'vx-safe-area', props.className]}
    style={{
      ...styleRecord(props.style),
      paddingTop: applied.top,
      paddingRight: applied.right,
      paddingBottom: applied.bottom,
      paddingLeft: applied.left,
    }}
  >
    <ConsumedInsetsProvider value={provided}>{props.children}</ConsumedInsetsProvider>
  </div>
}
