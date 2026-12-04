// @ts-nocheck — .mjs→.ts port: annotations pending (transitional)
// Bamboo's native build requires the extracted stylesheet inside the entry
// graph — same import apps/harness/macos/src/styles.ts makes for the real harness.
import 'virtual:bamboo.css'
import { harnessFontOptions } from '../../apps/harness/macos/src/fonts.ts'
import '@nativescript/macos-node-api'
import * as native from 'octane/universal/native'
import * as signals from 'octane/signals'
import * as signalsClient from 'octane/signals/client'
import * as internal from 'octane/internal/client'
import * as universalChildren from 'octane/internal/universal-children'
import * as renderer from '@octane-xplat/macos-appkit'
import { createAppKitWindow, fitWindowToContent } from '@octane-xplat/macos-appkit/host'

renderer.__installDevelopmentModules({
  'octane/universal/native': native,
  'octane/signals': signals,
  'octane/signals/client': signalsClient,
  'octane/internal/client': internal,
  'octane/internal/universal-children': universalChildren,
  '@octane-xplat/macos-appkit': renderer,
})

const contentSize = JSON.parse(process.env.OCTANE_PROBE_CONTENT_SIZE ?? 'null')
const appKit = createAppKitWindow({
  size: contentSize ?? undefined,
  title: 'Octane macOS spike',
  terminateAfterLastWindowClosed: true,
  rootOptions: harnessFontOptions,
})

let running = Promise.resolve()

function adapter() {
  let root
  const find = (id) => root?.__macosDebug.findId(id) ?? null
  const required = (id) => {
    const view = find(id)

    if (!view) {
      throw new Error('Missing probe view: ' + id)
    }

    return view
  }

  return {
    host: appKit,
    identity: 'AppKit/JavaScriptCore',
    interaction: 'appkit-action-dispatch',
    mount(Component, props) {
      root?.unmount()
      root = renderer.createMacOSRoot(appKit.contentView, harnessFontOptions)
      root.render(Component, { ...props, parentWindow: appKit.window })
      if (!contentSize) {
        fitWindowToContent(appKit.window)
      }
    },
    find,
    press(id) {
      root.__macosDebug.pressId(id)
    },
    setText(id, value) {
      root.__macosDebug.setText(id, value)
    },
    inspect(id) {
      appKit.contentView.layoutSubtreeIfNeeded()

      const view = required(id)
      const frame = view.frame
      const inRoot = view.convertRectToView(view.bounds, appKit.contentView)
      const rootHeight = Number(appKit.contentView.bounds.size.height)
      const alignment = view.alignmentRectForFrame?.(frame)

      return {
        text: String(view.stringValue ?? view.string ?? view.title ?? ''),
        value: String(view.stringValue ?? view.string ?? ''),
        frame: frame
          ? {
              x: Number(frame.origin.x),
              y: Number(frame.origin.y),
              width: Number(frame.size.width),
              height: Number(frame.size.height),
            }
          : null,
        // Keep frame in the native parent's coordinates for existing cases;
        // rootFrame is top-left based so page/scroll bounds are comparable.
        rootFrame: {
          x: Number(inRoot.origin.x),
          y: appKit.contentView.flipped
            ? Number(inRoot.origin.y)
            : rootHeight - Number(inRoot.origin.y) - Number(inRoot.size.height),
          width: Number(inRoot.size.width),
          height: Number(inRoot.size.height),
        },
        alignmentRect: alignment
          ? {
              x: Number(alignment.origin.x),
              y: Number(alignment.origin.y),
              width: Number(alignment.size.width),
              height: Number(alignment.size.height),
            }
          : null,
        superview: view.superview ? String(view.superview.constructor.name) : null,
        contentHeight: view.documentView
          ? Number(view.documentView.frame?.size?.height ?? 0)
          : undefined,
      }
    },
    dispose() {
      root?.unmount()
    },
  }
}

function reload() {
  running = running
    .then(async () => {
      const loaded = __hostRunFile(process.env.OCTANE_MACOS_DEV_BUNDLE)

      await loaded.start(adapter())
    })
    .catch((error) => console.error('[xplat-probe-host-error]', error?.stack ?? String(error)))
}

globalThis.__xplatOnInput = (line) => {
  if (line === 'reload') {
    reload()
  }
}

void appKit.applicationClosed.then(() => globalThis.__xplatStopHost?.())
appKit.app.finishLaunching()
appKit.app.activateIgnoringOtherApps(true)
reload()
