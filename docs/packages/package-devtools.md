# `@octane-xplat/devtools`

> Shared DevTools hub, client, and browser and macOS hosts for Octane Xplat apps

The devtools platform connects your running app to a separate devtools
window. `xplat dev` hosts the hub: the app and the Vite dev server each
register with it, and devtools panels exchange messages with either side
over named channels.

```sh
bun run xplat dev web     # app + dev-server backends in one session
bun run xplat devtools    # native devtools window, in a second terminal
```

`xplat devtools` opens the project you launched it from. If its development
server is down, the window waits for that project to start. The native download
includes the [Tweaks and Styles editors](package-tweaks.md). When available,
they appear first. The built-in tabs are **Actions**, **Logs**, and **Sessions**. On a narrow window, open **More tabs** to find the rest.

On macOS the first launch downloads the DevTools app from GitHub Releases.
Later launches of the same Xplat version reuse the download and can open offline.
The command works from a web-only project. Use **Keep on top** to keep the window
above other windows while you work.

In the macOS DevTools window, press **⌘W** to close it or **⌘M** to minimize it.
Click a text field and press **⌘V** to paste. The **Edit** menu also shows the
shortcuts for undo, redo, cut, copy, and select all.
Press **⌃⌘F** to enter or exit full screen.

To load the selected project's tabs in your browser, start its development
session and run this from the app directory in a second terminal. The app needs
its Vite toolchain installed. Open the loopback URL printed by the command.

```sh
bun run xplat devtools --web
```

Run the command again after editing a panel. Each build has its own URL and
stays available until the development session ends. For the built-in browser
tabs, open `/devtools/app/` on the running dev server.

## Open DevTools from the app

In a local browser app running under `xplat dev web`, hold **Alt+Shift** while
clicking an element to inspect it. To pick after releasing the keys, press
**Alt+Shift+I** to arm your next click. In either mode, a blue outline follows
the element under the pointer. Press **Alt+Shift+I** again or press **Escape**
to cancel the one-shot pick. **Styles** opens on the element you picked. It shows
its tag and ID alongside the component name when available. Expand the summary
to see classes and the path through the page. **Alt+Shift+L** opens the actions
registered in that browser tab.
**Alt+Shift+K** opens **Managed Dev** in projects that provide that panel.
If several app sessions are connected, choose the app in DevTools before
using its shortcuts.

On macOS, the shortcut opens the project's DevTools window or brings it
forward. Automatic opening uses the same project toolchain as
`xplat devtools --build-panels`. On other hosts, an open DevTools browser
panel can receive the selection. A development tool that manages the Vite
process can [open Managed Dev in the current browser tab](#open-managed-dev-inside-a-managed-web-app).

## Inspect a project and run actions

Open the three-dot **Project actions** menu in the top bar to copy the
project path or show the folder in Finder on macOS.

DevTools opens the first connected app in the session list. The top bar shows
its platform icon and app name. Click the name to switch to another connected
app. **Sessions** lists connected apps for troubleshooting.
Its **Diagnostics** section and the **Logs** tab cover the development server.

In **Actions**, find the action under its group heading and click anywhere on
the row. A row marked **Run** runs
immediately on the selected app. A row marked **Configure** opens the action's
inputs. Press **Enter** to run from an input field or **Escape** to return to the
same row. Use **Details** to see the data an action returns. For an action that
runs immediately, open its outcome from **Results** at the bottom of the list.

## Find and copy logs

On macOS, press **⌘F** to open **Logs** and focus **Find in logs**.
In **Logs**, type in **Find in logs** to narrow the list by message or level.
Click a row, then Shift-click another to select the range. Press **⌘C** on macOS
or **Ctrl+C** in other browsers to copy the selected rows as plain text with
timestamps, levels, and original line breaks.

Scroll up to pause following new entries. DevTools keeps your place as logs
arrive and when you return to the Logs tab. If that entry has aged out of the
list, you land at the start of the retained history. When the search field is
empty, click the down arrow to jump to the newest entry and resume following.

## Slow down motion in a running app

Open **Tweaks**, expand **Framework**, and turn on **Slow animations**. For the
selected app, a 300 ms transition takes about 1.2 seconds, and delays tied to the
animation slow down with it. Turn the toggle off to restore full speed.

From the app directory, use the CLI to read or change the rate while `xplat dev` is running. If more than one app is connected, use `xplat session list --json` to find the `appInstanceId` and pass it as `--instance`. The set command returns the effective rate after the app confirms it.

```sh
xplat motion set-rate --rate 0.5 --json
xplat motion get-rate --json
xplat motion set-rate --rate 1 --json
```

To start each new development instance at half speed, add the following to your app's `package.json`. Restart `xplat dev` after changing this setting.

```json
{
  "xplat": {
    "dev": {
      "motionRate": 0.5
    }
  }
}
```

App code can set the rate during `xplat dev`. All three controls update the same clock. Rates can be any number greater than `0` and at most `1`.

```ts
import { getMotionRate, setMotionRate } from '@octane-xplat/platform/motion/dev'

if (import.meta.env.DEV && !import.meta.env.SSR) {
  setMotionRate(0.5)
  console.log(getMotionRate())
}
```

Use a motion timer when app code needs to wait for visual work and the
animation has no completion callback. This example schedules a cancellable
300 ms delay in motion time.

```ts
import { scheduleMotionTimer } from '@octane-xplat/platform/motion-clock'

const cancel = scheduleMotionTimer(() => console.log('Visual delay elapsed'), 300)
// Call cancel() if the visual work is replaced or disposed before the delay.
```

Motion playback, UI scalar animations, and RollingText use motion time. The
control appears after the app loads a participating animation module or imports
the development API. Already-running host-delegated tweens finish at their
original speed. New Motion tweens use the shared clock at slow rates. Ordinary
timers, standalone CSS animations, OS navigation animations, and reduced-motion
settings keep their usual behavior. Windows uses the experimental WinUI host.
Linux is outside this feature's scope.

## Host a backend from another development tool

A tool that already starts the app can spawn
`xplat devtools --project <app-directory> --host-backend <entry.mjs>`
with a private pipe connected to stdin. Octane starts a discoverable loopback
hub for the selected app and runs the entry with Node from the app directory.
The entry receives `XPLAT_DEV_BACKEND` and can use `connectDevBackend` from
`@octane-xplat/devtools/backend`. Keep the grant in the backend process.

The tool that launches the host keeps the pipe open while the session is
active. Closing the pipe or exiting the launching process stops the backend
and retires the discovery record. A backend exit ends the hub too. An ordinary
`xplat devtools` invocation can open the session on macOS. The launching tool
remains responsible for starting the app and Vite.

Only one hub can own discovery for an app directory. If a new start reports
that a dev server is already running or starting, check the reported command
and PID against the process holding the indicated lock. Stop that session
through the tool that launched it, then retry.

### Open Managed Dev inside a managed web app

When your tool starts Vite for a local web app that contributes a
**Managed Dev** tab, set `XPLAT_DEVTOOLS_INLINE=managed-dev` on the Vite child.
Press **Alt+Shift+K** (**Option+Shift+K** on macOS) in the browser to open
the panel inside the current tab. The first open builds the project's panels
with its installed Vite toolchain. Restart the development session to pick up
changes to installed panels.

The same host-backend process must authorize the browser's loopback origin
in `XPLAT_EXTERNAL_DEV_APP_ORIGINS` and write the app grant to a private
absolute path you give it through `XPLAT_EXTERNAL_DEV_GRANT_FILE`.
Read that grant into `XPLAT_DEV_APP_BRIDGE` when starting Vite.

```js
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'

// Call this in the app directory after the host publishes its grant file.
async function startManagedVite(grantFile) {
  return spawn(process.execPath, [
    './node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5173', '--strictPort',
  ], {
    env: {
      ...process.env,
      XPLAT_DEV_APP_BRIDGE: await readFile(grantFile, 'utf8'),
      XPLAT_DEVTOOLS_INLINE: 'managed-dev',
    },
    stdio: 'inherit',
  })
}
```

Here `grantFile` is the private path used by the host, and the authorized
browser origin is `http://127.0.0.1:5173`. Other DevTools shortcuts keep
their usual behavior. The setting applies only to the development server.

## Add a panel plugin

A package contributes a devtools tab by pointing its manifest at a module
that default-exports a panel definition:

```json
{
  "octaneXplat": { "devtoolsPanel": "./devtools" }
}
```

The value names one of the package's own export subpaths. Define the panel
with `defineDevtoolsPanel`, which validates the id and returns the plugin:

```ts
import { defineDevtoolsPanel } from '@octane-xplat/devtools/panel'

export default defineDevtoolsPanel({
  id: 'tweaks', // /^[a-z][a-z0-9-]{0,31}$/, unique across plugins
  title: 'Tweaks',
  icon: 'xplat-wrench', // optional, an icon name registered with Octane UI
  Panel: MyPanel,
})
```

The optional `icon` names a registered Octane UI glyph. The title remains the accessible name when the browser shows compact tabs.

The panel component receives a `DevtoolsConnection` scoped to the selected
app and its backend target, plus the connection `state`. DevTools remounts
the panel when the selected app changes. Use the connection to read the
active session or send a message to that app.

```ts
import type { DevtoolsPanelPluginProps } from '@octane-xplat/devtools/panel'

function pingSelectedApp({ connection }: DevtoolsPanelPluginProps) {
  const [session] = connection.sessions()
  if (session) {
    connection.sendToApp('example-status', session.sessionId, { type: 'ping' })
  }
}
```

If your panel edits source files, register its existing Save action while
there are changes the editor can write. In the editor's `.tsx` file, call
this hook with the same eligibility check and callback as the Save button.
The returned cleanup disables **File → Save to Source** on macOS when the
editor becomes unavailable or closes.

```tsx
import { useEffect } from 'octane'
import type { DevtoolsPanelPluginProps } from '@octane-xplat/devtools/panel'

function useEditorSave(
  { registerSave }: DevtoolsPanelPluginProps,
  canSave: boolean,
  save: () => void,
) {
  useEffect(() => {
    if (canSave) {
      return registerSave?.(save)
    }
  }, [canSave, registerSave, save])
}
```

A package can contribute several tabs by listing export subpaths in display
order. Each module default-exports its own `defineDevtoolsPanel` result:

```json
{
  "octaneXplat": {
    "devtoolsPanel": ["./devtools", "./devtools/styles"]
  }
}
```

Discovered panels are collected from the project's `dependencies` and
`devDependencies` and from `octane-xplat`'s own dependencies when the
project uses the umbrella package. Use `--web` to open the selected project's
contributed tabs in the browser.
On a Mac with the project's Vite and macOS development packages installed,
use `--build-panels` to build the native window with those tabs.

```sh
bun run xplat devtools --web
bun run xplat devtools --build-panels
```

Entries that cannot be resolved or point outside their package are skipped
with a warning.

[API reference](https://octane-xplat.goddardai.org/api-devtools)
