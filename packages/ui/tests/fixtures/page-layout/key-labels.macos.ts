import type { NSView } from '@octane-xplat/platform/macos'
import type { ProbeContext } from '../../../../../tools/probe/context'

export function keyLabels(ctx: ProbeContext, id: string): string[] {
  const labels: string[] = []

  function visit(view: NSView) {
    if ('stringValue' in view && typeof view.stringValue === 'string' && view.stringValue) {
      labels.push(view.stringValue)
    }

    const subviews = view.subviews

    for (let index = 0; index < subviews.count; index++) {
      visit(subviews.objectAtIndex(index))
    }
  }

  visit(ctx.find(id))
  return labels
}
