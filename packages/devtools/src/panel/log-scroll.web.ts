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

export function logRowInput(
  select: (extend: boolean) => void,
): Pick<import('@octane-xplat/ui').PressableProps, 'onPress' | 'web'> {
  return {
    onPress: (event) => {
      if (event.source !== 'pointer') {
        select(false)
      }
    },
    web: {
      role: 'option',
      onclick: (event: MouseEvent) => {
        if (event.detail > 0) {
          select(event.shiftKey)
        }
      },
    },
  }
}

export function bindLogCopy(viewport: unknown, text: () => string | undefined): () => void {
  if (!(viewport instanceof HTMLElement)) {
    return () => {}
  }

  const copy = (event: ClipboardEvent) => {
    if (!event.clipboardData || viewport.ownerDocument.getSelection()?.toString()) {
      return
    }

    const value = text()

    if (value !== undefined) {
      event.clipboardData.setData('text/plain', value)
      event.preventDefault()
    }
  }

  viewport.addEventListener('copy', copy)
  return () => viewport.removeEventListener('copy', copy)
}

export function panelScrollOffset(viewport: unknown): number {
  return viewport instanceof HTMLElement ? viewport.scrollTop : 0
}

export function logRowRange(viewport: unknown, row: object | undefined) {
  if (
    !(viewport instanceof HTMLElement) ||
    !(row instanceof HTMLElement) ||
    !viewport.contains(row)
  ) {
    return
  }

  const rect = row.getBoundingClientRect()
  const start = rect.top - viewport.getBoundingClientRect().top + viewport.scrollTop

  return { start, end: start + rect.height }
}
