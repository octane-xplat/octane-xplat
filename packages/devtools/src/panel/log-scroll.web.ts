export function isLogViewportAtEnd(viewport: unknown): boolean {
  return (
    viewport instanceof HTMLElement &&
    viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 1
  )
}

export function observeLogViewport(viewport: unknown, update: () => void): () => void {
  if (!(viewport instanceof HTMLElement)) {
    return () => {}
  }

  viewport.addEventListener('scroll', update, { passive: true })
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : undefined
  resize?.observe(viewport)

  return () => {
    viewport.removeEventListener('scroll', update)
    resize?.disconnect()
  }
}
