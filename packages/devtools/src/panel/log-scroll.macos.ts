import { copyText, type PressableProps } from '@octane-xplat/ui'
import {
  NSApplication,
  NSEvent,
  NSEventMask,
  NSEventModifierFlags,
  NSNotificationCenter,
  NSTextView,
  NSViewBoundsDidChangeNotification,
  type NSScrollView,
  type NSView,
} from '@octane-xplat/platform/macos'

export function isLogViewportAtEnd(viewport: unknown): boolean {
  // The mounted ScrollableArea handle owns an NSScrollView on AppKit.
  const scrollView = viewport as NSScrollView | undefined
  const clip = scrollView?.contentView?.bounds
  const document = scrollView?.documentView

  if (!clip || !document) {
    return false
  }

  const maxOffset = Math.max(0, document.frame.size.height - clip.size.height)
  const distanceFromEnd = document.flipped ? maxOffset - clip.origin.y : clip.origin.y

  return distanceFromEnd <= 1
}

export function observeLogViewport(viewport: unknown, update: () => void): () => void {
  const scrollView = viewport as NSScrollView | undefined
  const clip = scrollView?.contentView

  if (!clip) {
    return () => {}
  }

  // ScrollableArea already enables bounds notifications on its clip view.
  const center = NSNotificationCenter.defaultCenter
  const token = center.addObserverForNameObjectQueueUsingBlock(
    NSViewBoundsDidChangeNotification,
    clip,
    null,
    update,
  )

  return () => center.removeObserver(token)
}

export function logRowInput(
  select: (extend: boolean) => void,
): Pick<PressableProps, 'onPress' | 'web'> {
  return {
    onPress: () => {
      const flags = Number(NSApplication.sharedApplication.currentEvent?.modifierFlags ?? 0)

      select(Boolean(flags & NSEventModifierFlags.Shift))
    },
  }
}

export function bindLogCopy(viewport: unknown, text: () => string | undefined): () => void {
  const view = viewport as NSScrollView | undefined
  const monitor = NSEvent.addLocalMonitorForEventsMatchingMaskHandler(
    NSEventMask.KeyDown,
    (event) => {
      const flags = Number(event.modifierFlags)

      if (
        !view?.window?.keyWindow ||
        event.window !== view.window ||
        view.window.firstResponder instanceof NSTextView ||
        !(flags & NSEventModifierFlags.Command) ||
        flags &
          (NSEventModifierFlags.Control |
            NSEventModifierFlags.Option |
            NSEventModifierFlags.Shift) ||
        event.charactersIgnoringModifiers?.toLowerCase() !== 'c'
      ) {
        return event
      }

      const value = text()

      if (value === undefined) {
        return event
      }

      void copyText(value)
      return null
    },
  )

  return () => NSEvent.removeMonitor(monitor)
}

export function panelScrollOffset(viewport: unknown): number {
  const scrollView = viewport as NSScrollView | undefined
  const clip = scrollView?.contentView?.bounds
  const document = scrollView?.documentView

  if (!clip || !document) {
    return 0
  }

  return document.flipped
    ? clip.origin.y
    : Math.max(0, document.frame.size.height - clip.size.height) - clip.origin.y
}

export function logRowRange(viewport: unknown, row: object | undefined) {
  const document = (viewport as NSScrollView | undefined)?.documentView
  // LogRow's AppKit Pressable ref owns an NSView.
  const view = row as NSView | undefined

  if (!document || !view || !view.isDescendantOf(document)) {
    return
  }

  const rect = view.convertRectToView(view.bounds, document)
  const start = document.flipped
    ? rect.origin.y
    : document.bounds.size.height - rect.origin.y - rect.size.height

  return { start, end: start + rect.size.height }
}
