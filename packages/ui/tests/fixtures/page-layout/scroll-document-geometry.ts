import type { ProbeContext } from '../../../../../tools/probe/context'

export function scrollDocument(ctx: ProbeContext, id: string) {
  const viewport: HTMLElement = ctx.find(id)

  return {
    clipWidth: viewport.clientWidth,
    clipHeight: viewport.clientHeight,
    documentWidth: viewport.scrollWidth,
    documentHeight: viewport.scrollHeight,
    inlineOffset: viewport.scrollLeft,
    blockOffset: viewport.scrollTop,
  }
}
