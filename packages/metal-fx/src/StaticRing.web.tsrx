/** @jsxImportSource @octane-xplat/jsx/dom */
import type { ViewProps } from '@octane-xplat/ui'

export function StaticRing({ style }: Pick<ViewProps, 'style'>): unknown @{
  <div aria-hidden="true" className="vx-metal-fx-overlay" style={style} />
}
