import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { transpileModule, ModuleKind, JsxEmit } from 'typescript-classic'
import { mockNativeBoundary } from './native-boundary.ts'

// Substitute the Objective-C boundary and the injected host globals: host
// startup, window controllers, delegate dispatch and the service merge are
// real; AppKit objects and OS event delivery are mocked.
const boundary = mockNativeBoundary(
  undefined,
  `
NativeObject.prototype.init = function() { return this }

const defaults = new Map()

export const NSUserDefaults = {
  standardUserDefaults: {
    stringForKey: (key) => (defaults.has(key) ? defaults.get(key) : null),
    setObjectForKey: (value, key) => void defaults.set(key, value),
    removeObjectForKey: (key) => void defaults.delete(key),
    synchronize: () => true,
  },
}

export const NSPasteboard = {
  generalPasteboard: {
    stringForType: () => null,
    clearContents() {},
    setStringForType: () => true,
  },
}

export const NSSharingServicePicker = undefined
export const NSEventMask = { Any: 0 }
export const NSApplicationActivationPolicy = { Regular: 0, Accessory: 1 }
export const NSApplicationDelegate = {}
export const NSWindowDelegate = {}

export const NSAccessibilityAnnouncementKey = 'AXAnnouncement'
export const NSAccessibilityAnnouncementRequestedNotification = 'AXAnnounce'
export const NSAccessibilityPriorityKey = 'AXPriority'
export const NSAccessibilityPriorityLevel = { Medium: 50 }
export function NSAccessibilityPostNotificationWithUserInfo() {
  globalThis.__announceCalls = (globalThis.__announceCalls || 0) + 1
  return true
}

export class NSPanel extends NSWindow {}

NSApplication.sharedApplication = {
  effectiveAppearance: {},
  addObserverForKeyPathOptionsContext() {},
  setActivationPolicy(policy) { this.policy = policy },
  activateIgnoringOtherApps() { this.activated = true },
  finishLaunching() {
    this.launchingFinished = true
    this.delegate.applicationDidFinishLaunching()
  },
  run() { this.didRun = true },
  stop() {},
  sendEvent() {},
  nextEventMatchingMaskUntilDateInModeDequeue: () => null,
  keyWindow: null,
  mainWindow: null,
  windows: { firstObject: null },
  delegate: null,
}

NSBundle.mainBundle = { infoDictionary: {}, bundleIdentifier: 'test.consumer' }
NSFileManager.defaultManager = { fileExistsAtPath: () => false }
NSWorkspace.sharedWorkspace = { openURL: () => true }
NSURL.URLWithString = (value) => (value ? { absoluteString: String(value) } : null)
NSURL.fileURLWithPath = (value) => ({ path: String(value) })

NSWindow.prototype.initWithContentRectStyleMaskBackingDefer = function() { return this }
NSWindow.prototype.center = function() {}
NSWindow.prototype.makeKeyAndOrderFront = function() { this.ordered = 'key' }
NSWindow.prototype.orderBack = function() { this.ordered = 'back' }
NSWindow.prototype.setFrameOrigin = function(origin) { this.origin = origin }
NSWindow.prototype.orderFront = function() {}
NSWindow.prototype.close = function() { this.__closed = true }
NSWindow.prototype.endSheet = function() {}
NSWindow.prototype.setContentSize = function() {}
NSWindow.prototype.beginSheetCompletionHandler = function() {}
NSWindow.prototype.addChildWindowOrdered = function() {}

NSScreen.screens = {
  count: 2,
  objectAtIndex: (index) => ({
    frame: { origin: { x: index * 1280, y: 0 }, size: { width: 1280, height: 800 } },
  }),
}

NSView.prototype.initWithFrame = function() {
  this.bounds = { origin: { x: 0, y: 0 }, size: { width: 0, height: 0 } }
  this.widthAnchor = { constraintEqualToConstant: (constant) => ({ active: false, constant }) }
  this.heightAnchor = this.widthAnchor
  return this
}

NSThread.mainThread = { threadDictionary: { objectForKey() { return null } } }
`,
)

// Node does not parse TSX. Lower its syntax for import only; the host chain
// does not execute the compiler-owned portal components in this fixture.
const syntax = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && context.parentURL) {
      const candidate = new URL(specifier + '.tsx', context.parentURL)

      if (existsSync(candidate)) {
        return next(candidate.href, context)
      }
    }

    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.endsWith('.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: transpileModule(
          readFileSync(new URL(url), 'utf8').replace('@jsxImportSource @octane-xplat/jsx', ''),
          {
            compilerOptions: { module: ModuleKind.ESNext, jsx: JsxEmit.React },
          },
        ).outputText,
      }
    }

    return next(url, context)
  },
})

const host = await import('../src/host.ts')
const { defineUniversalComponent } = await import('octane/universal/native')
const platform: any = await import('@octane-xplat/platform/macos')

const {
  runMacOSApp,
  createAppKitWindow,
  createHostedWindow,
  setWindowContentResolver,
  debugWindows,
} = host

const shared: any = (globalThis as any).__xplatMacosWindowing
const openSecondary: any = (globalThis as any).__xplatAppKitOpenWindow
const bridge: any = (globalThis as any).__xplatAppKit

test('host option validation rejects malformed arguments', () => {
  assert.throws(() => (runMacOSApp as any)(null, () => {}), {
    name: 'TypeError',
    message: 'runMacOSApp options must be an object',
  })

  assert.throws(() => (runMacOSApp as any)({}, 'mount'), {
    name: 'TypeError',
    message: 'runMacOSApp mount must be a function',
  })

  assert.throws(() => (createAppKitWindow as any)('options'), {
    name: 'TypeError',
    message: 'createAppKitWindow options must be an object',
  })

  assert.throws(() => createAppKitWindow({ terminateAfterLastWindowClosed: 'yes' as any }), {
    name: 'TypeError',
    message: 'createAppKitWindow terminateAfterLastWindowClosed must be a boolean',
  })

  assert.throws(() => (createAppKitWindow as any)({ size: { width: -4, height: 10 } }), {
    name: 'TypeError',
    message: 'createAppKitWindow size must have positive finite width and height',
  })

  assert.throws(() => (createHostedWindow as any)('options'), {
    name: 'TypeError',
    message: 'createHostedWindow options must be an object',
  })

  assert.equal(typeof openSecondary, 'function')
  assert.throws(() => openSecondary(null), {
    name: 'TypeError',
    message: 'openWindow options must be an object',
  })

  assert.throws(() => openSecondary({ kind: 'sideways' }), {
    name: 'RangeError',
    message: 'Unsupported macOS window kind: sideways',
  })

  assert.throws(() => (setWindowContentResolver as any)('resolver'), {
    name: 'TypeError',
    message: 'setWindowContentResolver expects a function or null',
  })
})

test('importing the host merges platform services onto the seeded bridge', () => {
  assert.equal(typeof bridge.storageSet, 'function')
  assert.equal(bridge.appState, 'active')
  assert.equal(bridge.appInfo.supported, true)
  assert.equal(bridge.appInfo.bundleId, 'test.consumer')

  bridge.storageSet('host-key', 'host-value')
  assert.equal(bridge.storageGet('host-key'), 'host-value')
  bridge.storageRemove('host-key')
  assert.equal(bridge.storageGet('host-key'), null)

  // appState is a live accessor over delegate events, not a frozen snapshot.
  createAppKitWindow({})
  assert.equal(typeof Object.getOwnPropertyDescriptor(bridge, 'appState')?.get, 'function')
  shared.appDelegate.applicationDidResignActive()
  assert.equal(bridge.appState, 'inactive')
  shared.appDelegate.applicationDidBecomeActive()
  assert.equal(bridge.appState, 'active')
})

test('openWindow enforces the resolver contract and unmounts on close', async () => {
  setWindowContentResolver(null)
  assert.throws(() => openSecondary({}), /setWindowContentResolver/)

  setWindowContentResolver(() => 'not-a-component')
  assert.throws(() => openSecondary({}), /openWindow component|setWindowContentResolver/)

  const seen: unknown[] = []

  setWindowContentResolver((data, controller) => {
    seen.push(data)
    assert.equal(controller.isClosed, false)
    return defineUniversalComponent('macos', () => null)
  })

  const controller = openSecondary({ data: { marker: 1 }, title: 'Secondary' })

  assert.equal(seen.length, 1)
  assert.equal(controller.kind, 'regular')
  assert.equal(controller.isClosed, false)
  assert.ok(controller.root)
  assert.equal(controller.window.title, 'Secondary')
  assert.equal(
    debugWindows().some((entry) => entry.title === 'Secondary'),
    true,
  )

  controller.close()
  await controller.closed
  assert.equal(controller.isClosed, true)
  assert.equal(controller.root, null)
  assert.equal(
    debugWindows().some((entry) => entry.title === 'Secondary'),
    false,
  )
})

test('closing the primary window clears it so services fall back to a live window', async () => {
  // Earlier tests created main windows that were never closed; retire
  // whatever holds the designation so this test owns it.
  if (shared.platformServices.primaryWindow) {
    shared.appDelegate.windowWillClose({ object: shared.platformServices.primaryWindow })
  }

  const primary = createAppKitWindow({ title: 'Primary' })
  const app: any = primary.app

  assert.equal(shared.platformServices.primaryWindow, primary.window)

  setWindowContentResolver(() => defineUniversalComponent('macos', () => null))
  const secondary = openSecondary({ title: 'Fallback' })

  // Opening another window does not take over the designation.
  assert.equal(shared.platformServices.primaryWindow, primary.window)

  app.keyWindow = secondary.window
  secondary.window.contentView.bounds = {
    origin: { x: 0, y: 0 },
    size: { width: 111, height: 222 },
  }

  shared.appDelegate.windowWillClose({ object: primary.window })
  await primary.windowClosed

  // The closed window is no longer primary; readers fall through to the
  // live key window instead of anchoring to the closed one.
  assert.equal(shared.platformServices.primaryWindow, null)
  assert.equal(bridge.windowSize.width, 111)
  assert.equal(bridge.windowSize.height, 222)

  // A later main window retakes the designation.
  const reopened = createAppKitWindow({ title: 'Reopened' })
  assert.equal(shared.platformServices.primaryWindow, reopened.window)

  shared.appDelegate.windowWillClose({ object: reopened.window })
  secondary.close()
  app.keyWindow = null
})

test('a failed openWindow releases the window and every registration', () => {
  const registrations = () => ({
    byNative: shared.byNative.size,
    parentWindows: shared.parentWindows.size,
    closeHandlers: shared.windowCloseHandlers.size,
  })
  const before = registrations()

  const originalClose = platform.NSWindow.prototype.close
  let closes = 0
  platform.NSWindow.prototype.close = function (this: unknown) {
    closes += 1
    return originalClose.call(this)
  }

  try {
    setWindowContentResolver(() => {
      throw new Error('resolver exploded')
    })
    assert.throws(() => openSecondary({}), /resolver exploded/)

    setWindowContentResolver(() => 'not-a-component')
    assert.throws(() => openSecondary({}), /setWindowContentResolver|component/)

    setWindowContentResolver(null)
    assert.throws(
      () =>
        openSecondary({
          component: defineUniversalComponent('macos', () => {
            throw new Error('render exploded')
          }),
        }),
      /render exploded/,
    )
  } finally {
    platform.NSWindow.prototype.close = originalClose
    setWindowContentResolver(null)
  }

  assert.deepEqual(registrations(), before)
  assert.equal(closes, 3)
})

test('createHostedWindow releases the window and registrations when presentation fails', () => {
  const registrations = () => ({
    byNative: shared.byNative.size,
    parentWindows: shared.parentWindows.size,
    closeHandlers: shared.windowCloseHandlers.size,
  })
  const before = registrations()

  const originalClose = platform.NSWindow.prototype.close
  let closes = 0
  platform.NSWindow.prototype.close = function (this: unknown) {
    closes += 1
    return originalClose.call(this)
  }

  try {
    const parent = {
      window: {
        beginSheetCompletionHandler() {
          throw new Error('sheet presentation failed')
        },
      },
    }

    assert.throws(
      () =>
        createHostedWindow({
          kind: 'dialog',
          parent: parent as any,
          size: { width: 240, height: 160 },
        }),
      /sheet presentation failed/,
    )
  } finally {
    platform.NSWindow.prototype.close = originalClose
  }

  assert.deepEqual(registrations(), before)
  assert.equal(closes, 1)
})

test('createAppKitWindow releases the window and registrations when presentation fails', () => {
  const originalOrder = platform.NSWindow.prototype.makeKeyAndOrderFront
  const originalClose = platform.NSWindow.prototype.close
  let closes = 0

  platform.NSWindow.prototype.makeKeyAndOrderFront = function () {
    throw new Error('orderFront failed')
  }
  platform.NSWindow.prototype.close = function (this: unknown) {
    closes += 1
    return originalClose.call(this)
  }

  try {
    const before = {
      closeHandlers: shared.windowCloseHandlers.size,
      resizeListeners: shared.platformServices.windowResizeListeners.size,
    }
    shared.platformServices.primaryWindow = null

    assert.throws(() => createAppKitWindow({}), /orderFront failed/)

    assert.deepEqual(
      {
        closeHandlers: shared.windowCloseHandlers.size,
        resizeListeners: shared.platformServices.windowResizeListeners.size,
      },
      before,
    )
    assert.equal(shared.platformServices.primaryWindow, null)
    assert.equal(closes, 1)
  } finally {
    platform.NSWindow.prototype.makeKeyAndOrderFront = originalOrder
    platform.NSWindow.prototype.close = originalClose
  }
})

test('AppKit automation keeps windows off the desktop unless foreground is requested', async () => {
  const automation = process.env.OCTANE_MACOS_AUTOMATION
  const background = process.env.OCTANE_MACOS_BACKGROUND
  const externalRunLoop = process.env.OCTANE_MACOS_EXTERNAL_RUNLOOP
  const app = platform.NSApplication.sharedApplication
  const wasActivated = app.activated

  process.env.OCTANE_MACOS_AUTOMATION = '1'
  process.env.OCTANE_MACOS_EXTERNAL_RUNLOOP = '1'
  delete process.env.OCTANE_MACOS_BACKGROUND
  app.activated = false

  try {
    const primary = createAppKitWindow()
    const hosted = createHostedWindow()
    app.finishLaunching()

    assert.equal(app.policy, platform.NSApplicationActivationPolicy.Accessory)
    assert.equal(app.activated, false)
    for (const window of [primary.window, hosted.window]) {
      assert.ok('ordered' in window && 'origin' in window)
      assert.equal(window.ordered, 'back')
      assert.deepEqual(window.origin, { x: 2561, y: 0 })
      const frame = { origin: { x: 2561, y: 0 }, size: { width: 640, height: 420 } }
      assert.equal(window.constrainFrameRectToScreen(frame, null), frame)
    }

    hosted.close()
    shared.appDelegate.windowWillClose({ object: primary.window })
    await primary.windowClosed

    process.env.OCTANE_MACOS_BACKGROUND = '0'
    const foreground = createAppKitWindow()
    app.finishLaunching()

    assert.equal(app.policy, platform.NSApplicationActivationPolicy.Regular)
    assert.equal(app.activated, true)
    assert.ok('ordered' in foreground.window)
    assert.equal(foreground.window.ordered, 'key')

    shared.appDelegate.windowWillClose({ object: foreground.window })
    await foreground.windowClosed
  } finally {
    app.activated = wasActivated
    if (automation === undefined) {
      delete process.env.OCTANE_MACOS_AUTOMATION
    } else {
      process.env.OCTANE_MACOS_AUTOMATION = automation
    }
    if (background === undefined) {
      delete process.env.OCTANE_MACOS_BACKGROUND
    } else {
      process.env.OCTANE_MACOS_BACKGROUND = background
    }
    if (externalRunLoop === undefined) {
      delete process.env.OCTANE_MACOS_EXTERNAL_RUNLOOP
    } else {
      process.env.OCTANE_MACOS_EXTERNAL_RUNLOOP = externalRunLoop
    }
  }
})

test('runMacOSApp calls mount cleanup once before unmount, then stops the host', async () => {
  const order: string[] = []
  let stopCalls = 0
  const priorStop = (globalThis as any).__xplatStopHost

  ;(globalThis as any).__xplatStopHost = () => {
    stopCalls += 1
  }

  process.env.OCTANE_MACOS_EXTERNAL_RUNLOOP = '1'

  let mounted: any = null

  runMacOSApp({ title: 'Host test' }, (target) => {
    mounted = target

    const unmount = target.root.unmount.bind(target.root)

    target.root.unmount = () => {
      order.push('unmount')
      unmount()
    }

    return () => order.push('cleanup')
  })

  assert.ok(mounted.app && mounted.window && mounted.contentView && mounted.root)
  assert.equal(mounted.window.title, 'Host test')
  assert.equal(mounted.app.launchingFinished, true)
  assert.equal(mounted.app.activated, true)

  shared.appDelegate.applicationWillTerminate()
  await new Promise((resolve) => setTimeout(resolve, 0))

  assert.deepEqual(order, ['cleanup', 'unmount'])
  assert.equal(mounted.window.delegate, null)
  assert.equal(mounted.app.delegate, null)
  assert.equal(stopCalls, 1)

  // A second stop request neither reruns teardown nor re-stops the host.
  ;(globalThis as any).__xplatStopHost()
  assert.deepEqual(order, ['cleanup', 'unmount'])
  assert.equal(stopCalls, 1)

  assert.throws(() => openSecondary({}), /application termination has started/)

  ;(globalThis as any).__xplatStopHost = priorStop
})

test.after(() => {
  syntax.deregister()
  boundary.deregister()
})
