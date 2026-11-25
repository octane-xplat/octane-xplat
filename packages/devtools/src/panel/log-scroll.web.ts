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
  let frame: number | undefined
  const resize =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          // Updating the overlay may render the viewport while resize delivery is in progress.
          if (frame === undefined) {
            frame = requestAnimationFrame(() => {
              frame = undefined
              update()
            })
          }
        })
      : undefined
  resize?.observe(viewport)

  return () => {
    viewport.removeEventListener('scroll', update)
    resize?.disconnect()
    if (frame !== undefined) {
      cancelAnimationFrame(frame)
    }
  }
}
