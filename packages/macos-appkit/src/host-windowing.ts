// AppKit windowing machinery shared by `runMacOSApp` and embedding hosts.
// Importing this module installs the host seams other packages read:
// `globalThis.__xplatAppKit` platform services, `__xplatAppKitOpenWindow`
// (the `openWindow` backend for @octane-xplat/ui), `__xplatAppKitMountSheet`,
// and the `__xplatMacosWindowing` state every loaded copy shares.
import '@nativescript/macos-node-api'
import type { MacOSRootOptions } from './runtime'
import { announceAppKit } from './host-announce'
import { notifyAppKitListeners, subscribeAppKitEvent } from './host-events'
import type { UniversalComponent, UniversalRoot } from 'octane/universal/native'
import {
  NSApplication,
  NSApplicationActivationPolicy,
  NSApplicationDelegate,
  NSBundle,
  NSEventMask,
  NSFileManager,
  NSObject,
  NSPanel,
  NSPasteboard,
  NSRectEdge,
  NSScreen,
  NSSharingServicePicker,
  NSURL,
  NSUserDefaults,
  NSView,
  NSWindow,
  NSWindowDelegate,
  NSWindowOrderingMode,
  NSWindowStyleMask,
  NSWorkspace,
  NativeClass,
} from '@octane-xplat/platform/macos'

import type { NSClass } from '@octane-xplat/platform/macos'

const app = NSApplication.sharedApplication

/** True when the embedding host owns the AppKit event loop (dev and packaged
 *  runs set OCTANE_MACOS_EXTERNAL_RUNLOOP); then startup finishes launching
 *  instead of calling `app.run()` and no JS event pump runs. */
export const externalRunLoopMode = () =>
  (
    globalThis as typeof globalThis & {
      process?: { env?: Record<string, string | undefined> }
    }
  ).process?.env?.OCTANE_MACOS_EXTERNAL_RUNLOOP === '1'

function backgroundWindowMode(): boolean {
  const env = typeof process === 'undefined' ? undefined : process.env
  const setting = env?.OCTANE_MACOS_BACKGROUND

  return setting === '1' || (setting !== '0' && env?.OCTANE_MACOS_AUTOMATION === '1')
}

export function activateAppKitApplication() {
  if (!backgroundWindowMode()) {
    app.activateIgnoringOtherApps(true)
  }
}

// The dev shell and the bundled app import this module as separate
// instances; windowing state is shared through globalThis so delegates
// registered by one copy see windows created by the other.

/** Presentation behavior of an AppKit window opened through `openWindow`. */
export type MacOSWindowKind = 'regular' | 'dialog' | 'popup'

/** A window or content size in points. */
export interface MacOSWindowSize {
  /** Horizontal extent in points. */
  width: number
  /** Vertical extent in points. */
  height: number
}

/** Controller for a window `openWindow` created — the object `openWindow`
 *  callers and `WindowContentResolver`s receive. */
export interface AppKitWindowController {
  /** Behavior contract this window was opened with. */
  kind: MacOSWindowKind
  /** The backing AppKit window. */
  window: NSWindow
  /** The `data` option `openWindow` received, or `null`. */
  data: unknown
  /** The Octane root mounted in `window`'s content view; `null` after close. */
  root: UniversalRoot | null
  /** Read-only for callers; the host flips it when the window finishes closing. */
  isClosed: boolean
  /** Resolves when the window closes for any reason. */
  closed: Promise<void>
  /** App-assigned close veto — returning `false` cancels a user close request. */
  onCloseRequested?: (() => boolean | void) | null
  /** Retitle the window. */
  setTitle(title: string): void
  /** Resize the window's content area. */
  setSize(next: MacOSWindowSize): void
  /** Close the window now, skipping the `onCloseRequested` veto. */
  close(): void
}

/** Controller for a `createHostedWindow` window hosting a non-Octane native
 *  view (for example a WKWebView) instead of a universal root. */
export interface HostedWindowController {
  /** The backing AppKit window. */
  window: NSWindow
  /** The window's content view to install the hosted view into. */
  contentView: NSView
  /** Resolves when the window closes for any reason. */
  closed: Promise<void>
  /** Read-only for callers; the host flips it when the window finishes closing. */
  readonly isClosed: boolean
  /** Retitle the window. */
  setTitle(title: string): void
  /** Close the window now. */
  close(): void
}

/**
 * Maps `openWindow({ data })` requests to the component a new window mounts.
 * Install it with `setWindowContentResolver` before calling `openWindow`
 * without an explicit `component`.
 *
 * @example
 * ```ts
 * setWindowContentResolver((data) => {
 *   if (data && typeof data === 'object' && 'docId' in data) return DocumentWindow
 *   return null
 * })
 * // openWindow({ data: { docId: 1 } }) now mounts DocumentWindow.
 * ```
 */
export type WindowContentResolver = (data: unknown, controller: AppKitWindowController) => unknown

/** Options accepted by the host's `openWindow` (the `__xplatAppKitOpenWindow`
 *  global `openWindow` from @octane-xplat/ui calls through). */
export interface MacOSOpenWindowOptions {
  /** Presentation behavior: `'regular'` independent window, `'dialog'` sheet
   *  on the parent, `'popup'` non-activating child panel. @default 'regular' */
  kind?: MacOSWindowKind
  /** Owning window for `'dialog'`/`'popup'` kinds — an `NSWindow` or a
   *  controller returned by `openWindow`/`createHostedWindow`.
   *  @default the key window */
  parent?: NSWindow | AppKitWindowController | HostedWindowController | null
  /** Requested window title. @default 'Octane window' */
  title?: string
  /** Requested content size in points. */
  size?: MacOSWindowSize
  /** Data handed to the installed `WindowContentResolver`. */
  data?: unknown
  /** Explicit component to mount, bypassing the resolver. */
  component?: UniversalComponent
  /** Props for `component`; defaults to `{ data, controller }` when omitted. */
  props?: unknown
  [key: string]: unknown
}

interface WindowControllerBase {
  window: NSWindow
  contentView?: NSView
  isClosed: boolean
  closed: Promise<void>
  onCloseRequested?: (() => boolean | void) | null
  setTitle(title: string): void
  close(): void
  __didClose(): void
}

interface ManagedAppKitWindowController extends AppKitWindowController, WindowControllerBase {
  kind: MacOSWindowKind
  data: unknown
  root: MacOSRoot | null
  setSize(next: MacOSWindowSize): void
}

type MacOSRoot = UniversalRoot & { __macosDebug?: { [key: string]: any } }

interface PlatformServices {
  appState: 'active' | 'inactive' | string
  appStateListeners: Set<() => void>
  windowResizeListeners: Set<(window?: NSWindow) => void>
  deepLinkListeners: Set<(url: string) => void>
  pendingUrls: string[]
  primaryWindow: NSWindow | null
}

interface MacosWindowingShared {
  resolver: WindowContentResolver | null
  appDelegate: AppDelegate | null
  backgroundWindowClass?: NSClass<NSWindow>
  byNative: Map<NSWindow, WindowControllerBase>
  terminateAfterLastWindowClosed: boolean
  windowCloseHandlers: Map<NSWindow, () => void>
  parentWindows: Map<NSWindow, NSWindow>
  running: boolean
  eventPumpErrorReported: boolean
  applicationClosed: Promise<void>
  resolveApplicationClosed?: (value: void | PromiseLike<void>) => void
  platformServices: PlatformServices
  rootOptions?: MacOSRootOptions
  createRoot?: (content: NSView, options?: MacOSRootOptions) => MacOSRoot
  terminating?: Set<() => void>
}

declare global {
  var __xplatMacosWindowing: MacosWindowingShared | undefined
  var __xplatAppKitOpenWindow:
    | ((options: MacOSOpenWindowOptions) => AppKitWindowController)
    | undefined

  var __xplatAppKitMountSheet:
    | ((
        component: UniversalComponent,
        props: unknown,
        options?: MacOSOpenWindowOptions,
      ) => AppKitWindowController)
    | undefined
}

const shared = (globalThis.__xplatMacosWindowing ??= {
  resolver: null,
  appDelegate: null,
  byNative: new Map(),
  terminateAfterLastWindowClosed: false,
} as MacosWindowingShared)

shared.terminateAfterLastWindowClosed ??= false

shared.windowCloseHandlers ??= new Map()
shared.parentWindows ??= new Map()
shared.running ??= true
shared.eventPumpErrorReported ??= false
shared.applicationClosed ??= new Promise((resolve) => {
  shared.resolveApplicationClosed = resolve
})

shared.platformServices ??= {
  appState: 'active',
  appStateListeners: new Set(),
  windowResizeListeners: new Set(),
  deepLinkListeners: new Set(),
  pendingUrls: [],
  primaryWindow: null,
}

const applicationClosed = shared.applicationClosed

function controllerFor(nativeWindow: NSWindow): WindowControllerBase | null {
  const direct = shared.byNative.get(nativeWindow)

  if (direct) {
    return direct
  }

  for (const [native, controller] of shared.byNative) {
    if (sameNativeWindow(native, nativeWindow)) {
      return controller
    }
  }

  return null
}

function sameNativeWindow(left: unknown, right: unknown): boolean {
  return (
    left === right ||
    Boolean(
      typeof left === 'object' &&
      left !== null &&
      'isEqual' in left &&
      typeof left.isEqual === 'function' &&
      left.isEqual(right),
    ) ||
    Boolean(
      typeof right === 'object' &&
      right !== null &&
      'isEqual' in right &&
      typeof right.isEqual === 'function' &&
      right.isEqual(left),
    )
  )
}

function closeOwnedWindows(parentWindow: NSWindow) {
  const children = [...shared.byNative.entries()]
    .filter(([nativeWindow]) => {
      const ownerWindow = shared.parentWindows.get(nativeWindow)

      return ownerWindow && sameNativeWindow(ownerWindow, parentWindow)
    })
    .map(([, controller]) => controller)

  for (const child of children) {
    try {
      child.close()
    } catch (error) {
      console.error('[macos] failed to close an owned window while closing its parent', error)
      try {
        child.window.close()
      } catch (closeError) {
        console.error('[macos] failed to close an owned AppKit window', closeError)
      }

      try {
        child.__didClose()
      } catch (cleanupError) {
        console.error('[macos] failed to finalize an owned window', cleanupError)
      }
    }
  }
}

function takeNativeWindowValue<T>(map: Map<NSWindow, T>, nativeWindow: NSWindow): T | null {
  const direct = map.get(nativeWindow)

  if (direct) {
    map.delete(nativeWindow)
    return direct
  }

  for (const [native, value] of map) {
    if (sameNativeWindow(native, nativeWindow)) {
      map.delete(native)
      return value
    }
  }

  return null
}

class AppDelegate extends NSObject {
  static ObjCProtocols = [NSApplicationDelegate, NSWindowDelegate]

  static {
    // ES class methods are non-enumerable, and the runtime only exports
    // enumerable prototype members as new ObjC methods — without this,
    // every delegate selector is invisible to AppKit. Same contract as
    // registerGestureClass in this package's gesture support.
    for (const name of Object.getOwnPropertyNames(this.prototype)) {
      if (name === 'constructor') {
        continue
      }

      const descriptor = Object.getOwnPropertyDescriptor(this.prototype, name)!

      Object.defineProperty(this.prototype, name, { ...descriptor, enumerable: true })
    }

    NativeClass(this)
  }

  applicationDidFinishLaunching() {
    activateAppKitApplication()
    // Under OCTANE_MACOS_EXTERNAL_RUNLOOP the host owns the event loop;
    // -stop: would terminate it and a JS pump would double-dispatch.
    // The stop+manual-pump handoff applies only to the stock app.run() path.
    if (externalRunLoopMode()) {
      return
    }

    app.stop(this)
    setTimeout(() => this.pumpEvents(), 0)
  }

  applicationShouldTerminateAfterLastWindowClosed() {
    return shared.terminateAfterLastWindowClosed
  }

  applicationDidBecomeActive() {
    shared.platformServices.appState = 'active'
    notifyAppKitListeners(shared.platformServices.appStateListeners, (listener) => listener())
  }

  applicationDidResignActive() {
    shared.platformServices.appState = 'inactive'
    notifyAppKitListeners(shared.platformServices.appStateListeners, (listener) => listener())
  }

  windowDidResize(notification: any) {
    const nativeWindow = notification.object

    notifyAppKitListeners(shared.platformServices.windowResizeListeners, (listener) =>
      listener(nativeWindow),
    )
  }

  applicationOpenURLs(_application: any, urls: any) {
    for (const url of urls ?? []) {
      const string = String(url?.absoluteString ?? url)

      if (shared.platformServices.deepLinkListeners.size === 0) {
        shared.platformServices.pendingUrls.push(string)
      } else {
        notifyAppKitListeners(shared.platformServices.deepLinkListeners, (listener) =>
          listener(string),
        )
      }
    }
  }

  windowShouldClose(nativeWindow: NSWindow) {
    const controller = controllerFor(nativeWindow)

    try {
      const shouldClose = controller?.onCloseRequested?.() !== false

      if (shouldClose) {
        closeOwnedWindows(nativeWindow)
      }

      return shouldClose
    } catch (error) {
      console.error('[macos] window close request handler failed', error)
      return false
    }
  }

  // A regular secondary window may outlive the main window. AppKit's
  // last-window policy handles application termination.
  windowWillClose(notification: any) {
    const nativeWindow = notification.object as NSWindow
    const controller = controllerFor(nativeWindow)

    // releasedWhenClosed keeps the NSWindow alive past close, so clear the
    // primary reference before teardown — otherwise service consumers keep
    // anchoring to the closed window instead of the live key/main window.
    if (sameNativeWindow(shared.platformServices.primaryWindow, nativeWindow)) {
      shared.platformServices.primaryWindow = null
    }

    if (controller) {
      controller.__didClose()
    } else {
      closeOwnedWindows(nativeWindow)
    }

    const closeHandler = takeNativeWindowValue(shared.windowCloseHandlers, nativeWindow)

    closeHandler?.()
  }

  applicationWillTerminate() {
    shared.running = false
    NSUserDefaults.standardUserDefaults.synchronize()
    for (const closeHandler of shared.windowCloseHandlers.values()) {
      closeHandler()
    }

    shared.windowCloseHandlers.clear()
    shared.platformServices.primaryWindow = null
    // Synchronous teardown seam for runMacOSApp — mount cleanup must run
    // before the root unmount queued by the close handlers above.
    notifyAppKitListeners(shared.terminating ?? new Set<() => void>(), (handler) => handler())
    shared.resolveApplicationClosed?.()
  }

  pumpEvents() {
    let delay = 10

    try {
      const event = app.nextEventMatchingMaskUntilDateInModeDequeue(
        NSEventMask.Any,
        null,
        'kCFRunLoopDefaultMode',
        true,
      )

      if (event !== null) {
        app.sendEvent(event)
      }

      shared.eventPumpErrorReported = false
    } catch (error) {
      if (!shared.eventPumpErrorReported) {
        console.error('[macos] AppKit event pump failed; retrying', error)
        shared.eventPumpErrorReported = true
      }

      delay = 100
    }

    if (shared.running) {
      setTimeout(() => this.pumpEvents(), delay)
    }
  }
}

function appDelegate(): AppDelegate {
  if (!shared.appDelegate) {
    shared.appDelegate = AppDelegate.new() as AppDelegate
  }

  return shared.appDelegate
}

// Internal hook for runMacOSApp — the handler runs synchronously inside
// applicationWillTerminate, before applicationClosed resolves and before the
// unmount queued by windowClosed settles.
export function onApplicationTerminating(handler: () => void) {
  shared.terminating ??= new Set()
  shared.terminating.add(handler)
}

// Platform services seam — @octane-xplat/platform's macOS index reads
// `globalThis.__xplatAppKit` for anything the JS side cannot reach.
function installPlatformServices() {
  // The renderer seeds the same global with observeHover/showAnchoredPopup —
  // merge onto it rather than replacing or bailing on an early return.
  const bridge = ((globalThis as any).__xplatAppKit ??= {})
  const services = shared.platformServices
  const info = NSBundle.mainBundle.infoDictionary ?? {}
  let windowSizeSnapshot: (MacOSWindowSize & { orientation: 'portrait' | 'landscape' }) | undefined

  // The window platform services read for geometry and presentation anchors:
  // the designated primary window while it is open, else AppKit's live
  // key/main window ordering. Declared inside installPlatformServices so the
  // extracted-function test seam sees the whole fallback chain.
  function currentServiceWindow(): NSWindow | null {
    return (
      services.primaryWindow ?? app.keyWindow ?? app.mainWindow ?? app.windows?.firstObject ?? null
    )
  }

  // Assigning would evaluate accessors once and freeze these live values.
  Object.defineProperties(
    bridge,
    Object.getOwnPropertyDescriptors({
      appInfo: {
        supported: true,
        version: (info as any).CFBundleShortVersionString ?? null,
        build: (info as any).CFBundleVersion ?? null,
        bundleId: NSBundle.mainBundle.bundleIdentifier ?? null,
      },
      get appState() {
        return services.appState
      },
      get windowSize() {
        const window = currentServiceWindow()

        const size = window?.contentView?.bounds?.size ??
          window?.contentView?.frame?.size ??
          window?.frame?.size ?? { width: 0, height: 0 }

        const width = Number(size.width ?? 0)
        const height = Number(size.height ?? 0)

        if (
          !windowSizeSnapshot ||
          windowSizeSnapshot.width !== width ||
          windowSizeSnapshot.height !== height
        ) {
          windowSizeSnapshot = {
            width,
            height,
            orientation: width >= height ? 'landscape' : 'portrait',
          }
        }

        return windowSizeSnapshot
      },
      announce(text: string) {
        if (shared.running) {
          announceAppKit(text, app)
        }
      },
      readClipboard() {
        const value = NSPasteboard.generalPasteboard.stringForType('public.utf8-plain-text')

        return value == null ? null : String(value)
      },
      writeClipboard(value: string) {
        const pasteboard = NSPasteboard.generalPasteboard

        pasteboard.clearContents()
        return Boolean(pasteboard.setStringForType(String(value), 'public.utf8-plain-text'))
      },
      shareContent({
        text,
        url,
        title,
        file,
      }: {
        text?: string
        url?: string
        title?: string
        file?: string
      }) {
        const anchor = currentServiceWindow()?.contentView

        if (!anchor || typeof NSSharingServicePicker === 'undefined') {
          return 'unavailable'
        }

        try {
          let items

          if (typeof file === 'string') {
            if (!NSFileManager.defaultManager.fileExistsAtPath(file)) {
              return 'unavailable'
            }

            items = [NSURL.fileURLWithPath(file)]
          } else if (typeof url === 'string') {
            const nativeUrl = NSURL.URLWithString(url)

            if (!nativeUrl) {
              return 'unavailable'
            }

            items = [nativeUrl, String(title ?? url)]
          } else if (typeof text === 'string') {
            items = [text]
          } else {
            return 'unavailable'
          }

          const picker = NSSharingServicePicker.alloc().initWithItems(items)
          const bounds = anchor.bounds
          const rect = {
            origin: {
              x: bounds.origin.x + bounds.size.width / 2,
              y: bounds.origin.y + bounds.size.height / 2,
            },
            size: { width: 0, height: 0 },
          }

          const edges: Record<string, number> =
            typeof NSRectEdge === 'object' && NSRectEdge ? NSRectEdge : {}

          picker.showRelativeToRectOfViewPreferredEdge(rect, anchor, edges.MinYEdge ?? 1)
          return 'shared'
        } catch (error) {
          console.error('[macos] share picker presentation failed', error)
          return 'unavailable'
        }
      },
      openUrl(url: string) {
        const target = NSURL.URLWithString(String(url))

        if (!target) {
          return false
        }

        return Boolean(NSWorkspace.sharedWorkspace.openURL(target))
      },
      openPath(path: string) {
        return Boolean(NSWorkspace.sharedWorkspace.openURL(NSURL.fileURLWithPath(String(path))))
      },
      storageGet(key: string) {
        const value = NSUserDefaults.standardUserDefaults.stringForKey(String(key))

        return value == null ? null : String(value)
      },
      storageSet(key: string, value: string) {
        NSUserDefaults.standardUserDefaults.setObjectForKey(String(value), String(key))
      },
      storageRemove(key: string) {
        NSUserDefaults.standardUserDefaults.removeObjectForKey(String(key))
      },
      storageFlush() {
        return Boolean(NSUserDefaults.standardUserDefaults.synchronize())
      },
      onAppStateChange(listener: () => void) {
        return subscribeAppKitEvent(services.appStateListeners, listener).dispose
      },
      onWindowResize(listener: (window?: NSWindow) => void) {
        return subscribeAppKitEvent(services.windowResizeListeners, listener).dispose
      },
      onDeepLink(listener: (url: string) => void) {
        const registration = subscribeAppKitEvent(services.deepLinkListeners, listener)
        const pending = services.pendingUrls.splice(0)

        for (const [index, url] of pending.entries()) {
          try {
            registration.dispatch(url)
          } catch (error) {
            registration.dispose()
            // Restore the failed and unattempted URLs before any newer queue.
            services.pendingUrls = pending.slice(index).concat(services.pendingUrls)
            throw error
          }
        }

        return registration.dispose
      },
      consumeInitialUrl() {
        return services.pendingUrls.shift() ?? null
      },
    }),
  )
}

try {
  installPlatformServices()
} catch (error) {
  console.error(
    '[macos] platform services seam failed to install; __xplatAppKit stays undefined',
    error,
  )
}

// `openWindow` from @octane-xplat/ui reaches the host through this global
// (windows.macos.ts). Function declaration hoisting covers the call order.
globalThis.__xplatAppKitOpenWindow ??= (options) => openWindow(options)

// Imperative sheets (sheet-service.macos) mount an arbitrary component in a
// dialog window; the controller's `closed` promise settles on dismissal.
globalThis.__xplatAppKitMountSheet ??= (component, props, options = {}) =>
  openWindow({ ...options, kind: 'dialog', component, props })

const REGULAR_STYLE =
  NSWindowStyleMask.Titled |
  NSWindowStyleMask.Closable |
  NSWindowStyleMask.Miniaturizable |
  NSWindowStyleMask.Resizable

function makeContentView(size: MacOSWindowSize): NSView {
  return NSView.alloc().initWithFrame({ origin: { x: 0, y: 0 }, size })
}

const WINDOW_KINDS = new Set(['regular', 'dialog', 'popup'])

function normalizeWindowSize(
  size: MacOSWindowSize | undefined,
  source = 'openWindow',
): MacOSWindowSize {
  if (
    !size ||
    typeof size !== 'object' ||
    !Number.isFinite(size.width) ||
    !Number.isFinite(size.height) ||
    size.width <= 0 ||
    size.height <= 0
  ) {
    throw new TypeError(`${source} size must have positive finite width and height`)
  }

  return { width: size.width, height: size.height }
}

function resolveParentWindow(
  parentOption: NSWindow | AppKitWindowController | HostedWindowController | null | undefined,
  kind: string,
): NSWindow | null {
  if (
    parentOption !== null &&
    typeof parentOption !== 'object' &&
    typeof parentOption !== 'function'
  ) {
    throw new TypeError('openWindow parent must be an AppKit window or window controller')
  }

  if ((parentOption as { isClosed?: unknown } | null | undefined)?.isClosed) {
    throw new Error('openWindow cannot use a closed parent window')
  }

  const explicitParent =
    parentOption && 'window' in parentOption ? parentOption.window : (parentOption as NSWindow)

  const parentWindow = explicitParent ?? (kind === 'regular' ? null : app.keyWindow)

  if (kind !== 'regular' && !parentWindow) {
    throw new Error(`openWindow kind "${kind}" requires a parent window`)
  }

  if (
    kind === 'dialog' &&
    typeof (parentWindow?.beginSheetCompletionHandler ?? (parentWindow as any)?.beginSheet) !==
      'function'
  ) {
    throw new TypeError('openWindow dialog parent must support AppKit sheets')
  }

  if (kind === 'popup' && typeof parentWindow?.addChildWindowOrdered !== 'function') {
    throw new TypeError('openWindow popup parent must support AppKit child windows')
  }

  return parentWindow
}

/** The application-level window resources `createAppKitWindow` returns — the
 *  shared `NSApplication`, the main window and its content view, the two
 *  lifecycle promises, and the shared delegate to detach on teardown. */
export interface AppKitWindow {
  /** The shared `NSApplication`. */
  app: NSApplication
  /** The main window this call created. */
  window: NSWindow
  /** The window's pinned content view — mount a root or hosted view here. */
  contentView: NSView
  /** Resolves once `applicationWillTerminate` runs. */
  applicationClosed: Promise<void>
  /** Resolves once `windowWillClose` runs for `window`. */
  windowClosed: Promise<void>
  /** The shared AppKit delegate installed on the app and host windows.
   *  Detach by assigning `null` during teardown. */
  delegate: AppKitHostDelegate | null
}

/** The shared AppKit application/window delegate the host installs. */
export interface AppKitHostDelegate extends NSObject {}

/** Options for `createAppKitWindow`. */
export interface CreateAppKitWindowOptions {
  /** Main window title. @default 'Octane App' */
  title?: string
  /** Main window content size in points. @default { width: 640, height: 420 } */
  size?: MacOSWindowSize
  /** End the application when its last window closes.
   *  @default false — AppKit's keep-running behavior */
  terminateAfterLastWindowClosed?: boolean
  /** Options for every Octane root `openWindow` creates (for example
   *  `{ fontFamily }`); `runMacOSApp` applies it to its main root too. */
  rootOptions?: MacOSRootOptions
}

function appKitWindowClass(kind: MacOSWindowKind): NSClass<NSWindow> {
  if (kind === 'popup') {
    return NSPanel
  }

  if (!backgroundWindowMode()) {
    return NSWindow
  }

  if (!shared.backgroundWindowClass) {
    class BackgroundAppKitWindow extends NSWindow {
      // AppKit otherwise moves a window back onto the display when it is
      // ordered or resized. Keep the real backing surface outside the desktop.
      override constrainFrameRectToScreen(frame: NSWindow['frame']): NSWindow['frame'] {
        return frame
      }

      static {
        Object.defineProperty(this.prototype, 'constrainFrameRectToScreen', { enumerable: true })
        NativeClass(this)
      }
    }

    shared.backgroundWindowClass = BackgroundAppKitWindow
  }

  return shared.backgroundWindowClass
}

function presentAppKitWindow(window: NSWindow) {
  if (!backgroundWindowMode()) {
    window.center()
    window.makeKeyAndOrderFront(app)
    return
  }

  const screens = NSScreen.screens
  let rightEdge = 0

  for (let index = 0; index < screens.count; index += 1) {
    const screen: NSScreen = screens.objectAtIndex(index)
    const frame = screen.frame

    rightEdge = Math.max(rightEdge, frame.origin.x + frame.size.width)
  }

  window.setFrameOrigin({ x: rightEdge + 1, y: 0 })
  window.orderBack(null)
}

/**
 * Create the application's main AppKit window, install the shared application
 * and window delegate, and return the mount target plus lifecycle promises.
 * Lower-level than `runMacOSApp` — use it for hosts that mount a non-Octane
 * view (for example a WKWebView) instead of a universal root.
 *
 * @example
 * ```ts
 * import { createAppKitWindow } from '@octane-xplat/macos-appkit/host'
 *
 * const host = createAppKitWindow({ title: 'Notes', terminateAfterLastWindowClosed: true })
 * // host.contentView is the NSView your content mounts into.
 * host.windowClosed.then(() => {
 *   host.window.delegate = null
 *   host.app.delegate = null
 * })
 * ```
 */
export function createAppKitWindow(options: CreateAppKitWindowOptions = {}): AppKitWindow {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('createAppKitWindow options must be an object')
  }

  const terminateAfterLastWindowClosed = options.terminateAfterLastWindowClosed ?? false

  if (typeof terminateAfterLastWindowClosed !== 'boolean') {
    throw new TypeError('createAppKitWindow terminateAfterLastWindowClosed must be a boolean')
  }

  const size = normalizeWindowSize(
    options.size ?? { width: 640, height: 420 },
    'createAppKitWindow',
  )

  if (options.rootOptions !== undefined) {
    if (options.rootOptions === null || typeof options.rootOptions !== 'object') {
      throw new TypeError('createAppKitWindow rootOptions must be an object')
    }

    shared.rootOptions = options.rootOptions
  }

  shared.terminateAfterLastWindowClosed = terminateAfterLastWindowClosed
  const background = backgroundWindowMode()

  app.setActivationPolicy(
    background ? NSApplicationActivationPolicy.Accessory : NSApplicationActivationPolicy.Regular,
  )
  if (background) {
    shared.platformServices.appState = 'inactive'
  }

  const nativeWindow = appKitWindowClass('regular')
    .alloc()
    .initWithContentRectStyleMaskBackingDefer(
      { origin: { x: 0, y: 0 }, size },
      REGULAR_STYLE,
      2,
      false,
    )

  nativeWindow.title = String(options.title ?? 'Octane App')
  nativeWindow.releasedWhenClosed = false
  nativeWindow.autorecalculatesKeyViewLoop = true

  let resolveWindowClosed!: () => void
  const windowClosed = new Promise<void>((resolve) => {
    resolveWindowClosed = resolve
  })

  // A failed open releases the same registrations a close would: the
  // pin-tracking listener, the close handler, the primary designation,
  // and the native window itself.
  let pinTracking: { dispose(): void } | undefined
  let contentView: NSView | undefined

  try {
    nativeWindow.delegate = appDelegate()
    app.delegate = shared.appDelegate as unknown as NSApplicationDelegate
    shared.platformServices.primaryWindow ??= nativeWindow

    contentView = makeContentView(size)
    // Pin the content size as a required constraint. Without it, every
    // required child-pin chain hands the solver a path where a nested
    // view's hugging priority (750) outranks the window↔content constraint
    // (WindowSizeStayPut, 500) — and AppKit resizes the window to the
    // content's fitting size. The pins track the last applied size so
    // explicit/user resizes still take: a fixed constant would lock the
    // window at its initial size forever.
    const widthPin = contentView.widthAnchor.constraintEqualToConstant(size.width)
    const heightPin = contentView.heightAnchor.constraintEqualToConstant(size.height)

    widthPin.active = true
    heightPin.active = true
    pinTracking = subscribeAppKitEvent(shared.platformServices.windowResizeListeners, (resized) => {
      if (resized !== nativeWindow) {
        return
      }

      const bounds = nativeWindow.contentView?.bounds?.size

      if (!bounds) {
        return
      }

      widthPin.constant = Number(bounds.width)
      heightPin.constant = Number(bounds.height)
    })

    nativeWindow.contentView = contentView

    // windowWillClose and applicationWillTerminate settle windowClosed
    // through this handler; it retires the pin tracker with the window.
    shared.windowCloseHandlers.set(nativeWindow, () => {
      pinTracking?.dispose()
      resolveWindowClosed()
    })

    presentAppKitWindow(nativeWindow)

    return {
      app,
      window: nativeWindow,
      contentView,
      applicationClosed,
      windowClosed,
      delegate: shared.appDelegate,
    }
  } catch (error) {
    const closeHandler = takeNativeWindowValue(shared.windowCloseHandlers, nativeWindow)

    closeHandler?.()
    pinTracking?.dispose()

    if (sameNativeWindow(shared.platformServices.primaryWindow, nativeWindow)) {
      shared.platformServices.primaryWindow = null
    }

    try {
      nativeWindow.close()
    } catch (closeError) {
      console.error('[macos] failed to close a window after setup failed', closeError)
    }

    throw error
  }
}

/**
 * Resize a window once to its content's fitting size — call after the first
 * render. Floored at the given size (scroll views report no intrinsic size,
 * so an unclamped fitting can collapse) and capped at the screen's visible
 * height. One-shot: the window stays resizable afterwards.
 *
 * @example
 * ```ts
 * root.render(App, {})
 * fitWindowToContent(window)
 * ```
 */
export function fitWindowToContent(
  nativeWindow: NSWindow | null | undefined,
  floor = { width: 640, height: 420 },
) {
  const contentView = nativeWindow?.contentView
  const fit = contentView?.fittingSize
  const width = Number(fit?.width)
  const height = Number(fit?.height)

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return
  }

  const screenHeight = Number(
    nativeWindow?.screen?.visibleFrame?.size?.height ??
      NSScreen.mainScreen?.visibleFrame?.size?.height ??
      0,
  )

  nativeWindow?.setContentSize({
    width: Math.max(floor.width, Math.ceil(width)),
    height: Math.max(
      floor.height,
      Math.min(Math.ceil(height), screenHeight > 0 ? screenHeight : height),
    ),
  })
}

/**
 * Install the app-owned resolver that maps `openWindow({ data })` requests to
 * the component each new window mounts. Pass `null` to remove it.
 *
 * @example
 * ```ts
 * import { setWindowContentResolver } from '@octane-xplat/macos-appkit/host'
 * import { openWindow } from '@octane-xplat/ui'
 *
 * setWindowContentResolver((data) =>
 *   data && typeof data === 'object' && 'kind' in data && data.kind === 'preview'
 *     ? PreviewWindow
 *     : null,
 * )
 * const win = openWindow({ data: { kind: 'preview' }, title: 'Preview' })
 * ```
 */
export function setWindowContentResolver(resolve: WindowContentResolver | null) {
  if (resolve !== null && typeof resolve !== 'function') {
    throw new TypeError('setWindowContentResolver expects a function or null')
  }

  shared.resolver = resolve
}

export function installWindowRootFactory(factory: NonNullable<MacosWindowingShared['createRoot']>) {
  shared.createRoot ??= factory
}

export function observeWindowResize(window: NSWindow, listener: () => void): () => void {
  return subscribeAppKitEvent(shared.platformServices.windowResizeListeners, (resized) => {
    if (resized && sameNativeWindow(resized, window)) {
      listener()
    }
  }).dispose
}

/**
 * Open a macOS window hosting its own Octane root. `kind` is a behavior
 * contract: 'regular' opens an independent window, 'dialog' presents as a
 * sheet on the parent (default: key window), 'popup' is a non-activating
 * child panel. Requested size and title are hints.
 *
 * The `openWindow` API in @octane-xplat/ui reaches this through the installed
 * `__xplatAppKitOpenWindow` global; call it directly only when mounting
 * AppKit windows without the shared UI package.
 *
 * @example
 * ```ts
 * const controller = openWindow({
 *   component: InspectorWindow,
 *   title: 'Inspector',
 *   size: { width: 360, height: 480 },
 * })
 * await controller.closed
 * ```
 */
export function openWindow(options: MacOSOpenWindowOptions = {}): AppKitWindowController {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('openWindow options must be an object')
  }

  if (!shared.running) {
    throw new Error('Cannot open a macOS window after application termination has started')
  }

  const createRoot = shared.createRoot
  if (!createRoot) {
    throw new Error('The macOS host has no window root factory')
  }

  const kind = options.kind ?? 'regular'
  const parentOption = options.parent ?? null

  if (!WINDOW_KINDS.has(kind)) {
    throw new RangeError(`Unsupported macOS window kind: ${String(kind)}`)
  }

  const parentWindow = resolveParentWindow(parentOption, kind)
  const defaultSize = kind === 'regular' ? { width: 480, height: 320 } : { width: 360, height: 200 }

  const size = normalizeWindowSize(options.size ?? defaultSize)

  const styleMask =
    kind === 'regular'
      ? REGULAR_STYLE
      : kind === 'popup'
        ? (NSWindowStyleMask.NonactivatingPanel ?? 128) |
          NSWindowStyleMask.Titled |
          NSWindowStyleMask.Closable
        : NSWindowStyleMask.Titled | NSWindowStyleMask.Closable

  let nativeWindow: NSWindow | undefined
  let controller: ManagedAppKitWindowController | undefined

  try {
    nativeWindow = appKitWindowClass(kind)
      .alloc()
      .initWithContentRectStyleMaskBackingDefer(
        { origin: { x: 0, y: 0 }, size },
        styleMask,
        2,
        false,
      )

    if (!nativeWindow) {
      throw new Error('AppKit failed to initialize the window')
    }

    nativeWindow.title = String(options.title ?? 'Octane window')
    nativeWindow.releasedWhenClosed = false
    nativeWindow.autorecalculatesKeyViewLoop = true
    nativeWindow.delegate = appDelegate()
    nativeWindow.contentView = makeContentView(size)

    let resolveWindowClosed!: () => void

    controller = {
      kind,
      window: nativeWindow,
      data: options.data ?? null,
      root: null,
      isClosed: false,
      closed: new Promise<void>((resolve) => {
        resolveWindowClosed = resolve
      }),
      onCloseRequested: null,
      setTitle(title: string) {
        nativeWindow!.title = String(title)
      },
      setSize(next: MacOSWindowSize) {
        nativeWindow!.setContentSize(normalizeWindowSize(next, 'setSize'))
      },
      // Explicit close is a command; NSWindow.close() skips windowShouldClose,
      // which is reserved for user/performClose requests and their veto callback.
      close() {
        if (controller!.isClosed) {
          return
        }

        closeOwnedWindows(nativeWindow!)
        if (kind === 'dialog' && parentWindow) {
          parentWindow.endSheet(nativeWindow!)
        } else {
          nativeWindow!.close()
        }

        controller!.__didClose()
      },
      __didClose() {
        if (controller!.isClosed) {
          return
        }

        controller!.isClosed = true
        try {
          closeOwnedWindows(nativeWindow!)
        } catch (error) {
          console.error('[macos] failed to close owned windows while closing a window', error)
        }

        shared.byNative.delete(nativeWindow!)
        shared.parentWindows.delete(nativeWindow!)

        const root = controller!.root

        controller!.root = null
        try {
          root?.unmount()
        } catch (error) {
          console.error('[macos] window root unmount failed', error)
        } finally {
          resolveWindowClosed()
        }
      },
    }

    shared.byNative.set(nativeWindow, controller)
    if (kind !== 'regular') {
      shared.parentWindows.set(nativeWindow, parentWindow!)
    }

    const component =
      options.component ??
      (typeof shared.resolver === 'function' ? shared.resolver(controller.data, controller) : null)

    if (typeof component !== 'function') {
      throw new Error(
        options.component == null
          ? 'Install setWindowContentResolver() before calling openWindow()'
          : 'openWindow component must resolve to a component',
      )
    }

    controller.root = createRoot(nativeWindow.contentView, shared.rootOptions)
    controller.root.render(
      component as UniversalComponent,
      options.props ?? { data: controller.data, controller },
    )

    if (kind === 'dialog') {
      const beginSheet =
        parentWindow!.beginSheetCompletionHandler ?? (parentWindow as any).beginSheet

      beginSheet.call(parentWindow, nativeWindow, null as any)
    } else if (kind === 'popup') {
      parentWindow!.addChildWindowOrdered(nativeWindow, NSWindowOrderingMode?.Above ?? 1)
      nativeWindow.orderFront(null)
    } else {
      presentAppKitWindow(nativeWindow)
    }
  } catch (error) {
    try {
      controller?.__didClose()
    } catch (cleanupError) {
      console.error('[macos] failed to clean up a window after setup failed', cleanupError)
    }

    try {
      nativeWindow?.close()
    } catch (closeError) {
      console.error('[macos] failed to close a window after setup failed', closeError)
    }

    throw error
  }

  return controller
}

/**
 * Create a bare AppKit window for a non-Octane host view (for example a
 * desktop WKWebView). Unlike `openWindow`, this does not create a universal
 * root — callers install their own view into `contentView`.
 *
 * @example
 * ```ts
 * const controller = createHostedWindow({ title: 'Browser', size: { width: 800, height: 600 } })
 * const webView = createMacOSWebView(controller.contentView)
 * await controller.closed
 * ```
 */
export function createHostedWindow(options: MacOSOpenWindowOptions = {}): HostedWindowController {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('createHostedWindow options must be an object')
  }

  if (!shared.running) {
    throw new Error('Cannot open a macOS window after application termination has started')
  }

  const kind = options.kind ?? 'regular'

  if (!['regular', 'dialog'].includes(kind)) {
    throw new RangeError(`Unsupported hosted macOS window kind: ${String(kind)}`)
  }

  const parentWindow = kind === 'dialog' ? resolveParentWindow(options.parent, kind) : null
  const size = normalizeWindowSize(
    options.size ?? { width: 640, height: 480 },
    'createHostedWindow',
  )

  let nativeWindow: NSWindow | undefined
  let finalizeClose: (() => void) | undefined
  let controller: (HostedWindowController & WindowControllerBase) | undefined

  try {
    nativeWindow = appKitWindowClass(kind)
      .alloc()
      .initWithContentRectStyleMaskBackingDefer(
        { origin: { x: 0, y: 0 }, size },
        REGULAR_STYLE,
        2,
        false,
      )

    nativeWindow.title = String(options.title ?? 'Octane window')
    nativeWindow.releasedWhenClosed = false
    nativeWindow.autorecalculatesKeyViewLoop = true
    nativeWindow.delegate = appDelegate()
    nativeWindow.contentView = makeContentView(size)

    if (parentWindow) {
      shared.parentWindows.set(nativeWindow, parentWindow)
    }

    let resolveWindowClosed!: () => void
    const closed = new Promise<void>((resolve) => {
      resolveWindowClosed = resolve
    })

    let isClosed = false

    finalizeClose = () => {
      if (isClosed) {
        return
      }

      isClosed = true
      shared.windowCloseHandlers.delete(nativeWindow!)
      shared.byNative.delete(nativeWindow!)
      shared.parentWindows.delete(nativeWindow!)
      resolveWindowClosed()
    }

    controller = {
      window: nativeWindow,
      contentView: nativeWindow.contentView,
      closed,
      get isClosed() {
        return isClosed
      },
      setTitle(title: string) {
        nativeWindow!.title = String(title)
      },
      close() {
        if (isClosed) {
          return
        }

        if (kind === 'dialog' && parentWindow) {
          parentWindow.endSheet(nativeWindow!)
        } else {
          nativeWindow!.close()
        }

        finalizeClose!()
      },
      __didClose() {
        finalizeClose!()
      },
    }

    shared.byNative.set(nativeWindow, controller)
    shared.windowCloseHandlers.set(nativeWindow, finalizeClose)

    if (kind === 'dialog' && parentWindow) {
      const beginSheet =
        parentWindow.beginSheetCompletionHandler ?? (parentWindow as any).beginSheet

      beginSheet.call(parentWindow, nativeWindow, null as any)
    } else {
      presentAppKitWindow(nativeWindow)
    }
  } catch (error) {
    try {
      finalizeClose?.()
    } catch (cleanupError) {
      console.error('[macos] failed to clean up a hosted window after setup failed', cleanupError)
    }

    if (nativeWindow) {
      // finalizeClose may never have been installed; drop partial registrations.
      shared.windowCloseHandlers.delete(nativeWindow)
      shared.byNative.delete(nativeWindow)
      shared.parentWindows.delete(nativeWindow)

      try {
        nativeWindow.close()
      } catch (closeError) {
        console.error('[macos] failed to close a hosted window after setup failed', closeError)
      }
    }

    throw error
  }

  return controller!
}

/**
 * Snapshot/press handles for every secondary window, used by dev automation.
 * Each entry carries the window title and its Octane root's `__macosDebug`
 * surface when the root exposes one.
 *
 * @example
 * ```ts
 * for (const entry of debugWindows()) {
 *   console.log(entry.title, entry.debug?.snapshot())
 * }
 * ```
 */
export function debugWindows(): { title: string; debug: Record<string, unknown> | null }[] {
  return [...shared.byNative.entries()].map(([nativeWindow, controller]) => ({
    title: String(nativeWindow.title ?? ''),
    debug: (controller as ManagedAppKitWindowController).root?.__macosDebug ?? null,
  }))
}
