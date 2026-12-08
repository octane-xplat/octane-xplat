import type { ProbeContext } from '../../../../../tools/probe/context'

type ScrollViewport = {
  clientWidth: number
  clientHeight: number
  scrollWidth: number
  scrollHeight: number
  scrollLeft: number
  scrollTop: number
}

export function scrollDocument(ctx: ProbeContext, id: string) {
  const viewport: ScrollViewport = ctx.find(id)

  return {
    clipWidth: viewport.clientWidth,
    clipHeight: viewport.clientHeight,
    documentWidth: viewport.scrollWidth,
    documentHeight: viewport.scrollHeight,
    inlineOffset: viewport.scrollLeft,
    blockOffset: viewport.scrollTop,
  }
}
