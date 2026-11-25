export function isLogViewportAtEnd(viewport: unknown): boolean {
  return (
    viewport instanceof HTMLElement &&
    viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 1
  )
}
