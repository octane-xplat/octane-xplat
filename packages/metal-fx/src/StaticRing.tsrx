/** @jsxImportSource @octane-xplat/jsx */
import type { ViewProps } from '@octane-xplat/ui'

export function StaticRing({ style }: Pick<ViewProps, 'style'>): unknown @{
  <masonview
    accessible={false}
    {...{ isUserInteractionEnabled: false }}
    className="vx-metal-fx-overlay"
    style={style}
  />
}
