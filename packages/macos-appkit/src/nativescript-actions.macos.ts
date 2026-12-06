import { GestureTypes, type View } from '@nativescript/core'
import {
  interop,
  NSButton,
  NSEvent,
  NSView,
  type NSPoint,
  type NSRect,
  type NSSize,
} from '@octane-xplat/platform/macos'
import { registerGestureClass } from './gestures'

function isActionEnabled(view: View): boolean {
  return view.isEnabled && view.isUserInteractionEnabled && !view.accessibilityState?.disabled
}

function canDispatchAction(view: View): boolean {
  return isActionEnabled(view) && !view.accessibilityState?.readonly
}

export function activateNativeScriptView(view: View): boolean {
  if (!canDispatchAction(view)) {
    return false
  }

  const native = view.nativeViewProtected
  if (native instanceof NSButton) {
    native.performClick(null)
    return true
  }

  const observers = view.getGestureObservers(GestureTypes.tap) ?? []
  const observesEvent = view.hasListeners('tap')
  if (!observers.length && !observesEvent) {
    return false
  }

  const event = {
    type: GestureTypes.tap,
    eventName: 'tap',
    object: view,
    view,
    ios: undefined,
    android: undefined,
    getPointerCount: () => 0,
    getX: () => 0,
    getY: () => 0,
  }
  if (observesEvent) {
    view.notify(event)
  }
  for (const observer of [...observers]) {
    observer.callback?.call(observer.context, event)
  }
  return true
}

const owners = new WeakMap<object, View>()
const intrinsicSizes = new WeakMap<object, () => NSSize | undefined>()

function actionRole(role: unknown) {
  switch (role) {
    case 'button':
      return 'AXButton'
    case 'link':
      return 'AXLink'
    case 'adjustable':
      return 'AXSlider'
    case 'progressBar':
      return 'AXProgressIndicator'
  }
}

export function setNativeScriptActionRole(native: NSView, role: unknown) {
  if (!owners.has(native)) {
    return
  }
  const mapped = actionRole(role)
  native.accessibilityRole =
    mapped ?? (typeof role === 'string' && role.startsWith('AX') ? role : 'AXGroup')
  native.accessibilityElement = mapped !== undefined
}

export function syncNativeScriptActionEnabled(native: NSView) {
  const owner = owners.get(native)

  if (owner) {
    native.accessibilityEnabled = isActionEnabled(owner)
  }
}

export function syncNativeScriptActionExpanded(native: NSView) {
  const owner = owners.get(native)

  if (!owner) {
    return
  }

  const expanded = owner.accessibilityState?.expanded

  if (typeof expanded === 'boolean' || native.accessibilityExpanded) {
    native.accessibilityExpanded = expanded === true
  }
}

class CoreActionView extends NSView {
  static ObjCExposedMethods = {
    accessibilityPerformPress: { params: [], returns: interop.types.bool },
    accessibilityPerformIncrement: { params: [], returns: interop.types.bool },
    accessibilityPerformDecrement: { params: [], returns: interop.types.bool },
  }

  static {
    registerGestureClass(this)
  }

  // @ts-expect-error ObjC accessor implements a generated native property.
  get intrinsicContentSize(): NSSize {
    return intrinsicSizes.get(this)?.() ?? { width: -1, height: -1 }
  }

  // @ts-expect-error AppKit permits nil but the generated signature omits it.
  hitTest(point: NSPoint): NSView | null {
    return owners.get(this)?.isUserInteractionEnabled === false ? null : super.hitTest(point)
  }

  // AppKit exposes these methods as properties in its generated declarations.
  // @ts-expect-error ObjC method implements a native readonly property.
  acceptsFirstResponder() {
    const owner = owners.get(this)
    return Boolean(
      owner &&
      (owner.hasListeners('tap') || owner.getGestureObservers(GestureTypes.tap)?.length) &&
      canDispatchAction(owner),
    )
  }

  // @ts-expect-error ObjC method implements a native readonly property.
  canBecomeKeyView() {
    return this.acceptsFirstResponder() && !this.hiddenOrHasHiddenAncestor
  }

  accessibilityPerformPress() {
    const owner = owners.get(this)
    return Boolean(owner && this.acceptsFirstResponder() && activateNativeScriptView(owner))
  }

  private adjustAccessibility(eventName: 'accessibilityIncrement' | 'accessibilityDecrement') {
    const owner = owners.get(this)
    if (
      !owner ||
      this.accessibilityRole !== 'AXSlider' ||
      !canDispatchAction(owner) ||
      !owner.hasListeners(eventName)
    ) {
      return false
    }
    owner.notify({ eventName, object: owner })
    return true
  }

  accessibilityPerformIncrement() {
    return this.adjustAccessibility('accessibilityIncrement')
  }

  accessibilityPerformDecrement() {
    return this.adjustAccessibility('accessibilityDecrement')
  }

  keyDown(event: NSEvent) {
    const modifiers = Number(event.modifierFlags) & ((1 << 18) | (1 << 19) | (1 << 20))
    if (
      !modifiers &&
      (event.keyCode === 36 || event.keyCode === 49) &&
      this.accessibilityPerformPress()
    ) {
      return
    }
    super.keyDown(event)
  }
}

export function createNativeScriptActionView(
  owner: View,
  frame: NSRect,
  getIntrinsicSize?: () => NSSize | undefined,
): NSView {
  const native = CoreActionView.alloc().initWithFrame(frame)
  owners.set(native, owner)
  if (getIntrinsicSize) {
    intrinsicSizes.set(native, getIntrinsicSize)
  }
  // The bridge binds the accessors above as native properties.
  const view = native as unknown as NSView
  syncNativeScriptActionEnabled(view)
  syncNativeScriptActionExpanded(view)
  return view
}

export function releaseNativeScriptActionView(native: NSView) {
  owners.delete(native)
  intrinsicSizes.delete(native)
}
