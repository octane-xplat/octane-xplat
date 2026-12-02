import type { NSScrollView } from '@octane-xplat/platform/macos'
import type { ProbeContext } from '../../../../../tools/probe/context'

export function scrollDocument(ctx: ProbeContext, id: string) {
  const viewport: NSScrollView = ctx.find(id)
  const clip = viewport.contentView.bounds
  const document = viewport.documentView!.frame

  return {
    clipWidth: clip.size.width,
    clipHeight: clip.size.height,
    documentWidth: document.size.width,
    documentHeight: document.size.height,
    inlineOffset: clip.origin.x,
    blockOffset: Math.max(0, document.size.height - clip.size.height - clip.origin.y),
  }
}
