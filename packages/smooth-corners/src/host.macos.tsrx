import './host-surface.css'
import {
  CAShapeLayer,
  CATransaction,
  NSNotificationCenter,
  NSViewFrameDidChangeNotification,
  type NSView,
} from '@octane-xplat/platform/macos'

import { generateCommands } from './path'
import { toCGPath } from './apply.macos'
import type { CornerOptions } from './props'
import { useCornerBinding, type CornerHostRef } from './host-binding.tsrx'

function isAppKitView(view: unknown): view is NSView {
  return typeof view === 'object' && view !== null && 'postsFrameChangedNotifications' in view
}

function bindCorners(host: object, options: CornerOptions) {
  const view = 'nativeViewProtected' in host ? host.nativeViewProtected : host

  if (!isAppKitView(view)) {
    throw new TypeError('Smooth corners require an AppKit view')
  }

  view.wantsLayer = true

  const layer = view.layer
  const mask = CAShapeLayer.alloc().init()
  let previous = layer.mask

  const apply = () => {
    const { width, height } = view.bounds.size

    if (width <= 0 || height <= 0) {
      return
    }

    if (layer.mask !== mask) {
      previous = layer.mask
    }

    const path = toCGPath(generateCommands(width, height, options), height)

    CATransaction.begin()
    try {
      CATransaction.setDisableActions(true)
      mask.frame = { origin: { x: 0, y: 0 }, size: { width, height } }
      mask.path = path
      if (layer.mask !== mask) {
        layer.mask = mask
      }
    } finally {
      CATransaction.commit()
    }
  }

  // AppKit Core and the direct renderer both expose the underlying NSView.
  // Leave notifications enabled for other paint and layout observers.
  view.postsFrameChangedNotifications = true

  const center = NSNotificationCenter.defaultCenter

  apply()

  const token = center.addObserverForNameObjectQueueUsingBlock(
    NSViewFrameDidChangeNotification,
    view,
    null,
    apply,
  )

  return {
    update(next: CornerOptions) {
      options = next
      apply()
    },
    dispose() {
      center.removeObserver(token)
      if (layer.mask === mask) {
        layer.mask = previous
      }
    },
  }
}

export function useCornerHost(options: CornerOptions | undefined): CornerHostRef {
  return useCornerBinding(options, bindCorners)
}
