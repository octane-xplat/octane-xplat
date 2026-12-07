# Test the DevTools UI

Use the browser workspace to exercise the shared DevTools panel with simulated
sessions, repeatable log traffic, and editable fixtures.

After installing the repository dependencies, start the browser preview from
the repository root and open the loopback URL Vite prints.

```sh
bun run turbo run dev:web --filter=@octane-xplat/devtools-desktop
```

Once Turbo has prepared the workspace, `bun run dev:web` from `apps/devtools`
starts Vite directly.

The panel opens on **Tweaks** with two simulated apps in a 420 × 720 frame, the
initial macOS content size. **Styles** sits beside it. Use the vertical ellipsis
at the end of the tab row to find tabs that overflow. Use the toolbar above the
frame to run these checks.

| Area | What to try |
| --- | --- |
| Sessions | Choose **Connected · 24 sessions** to see duplicate names, long labels, and sessions that are starting or disconnected. Open **Diagnostics** to see the backends. |
| Actions | Run **Refresh catalog**, configure **Seed demo inventory**, or enable **Fail actions** to see an error. To interrupt a run, enable **Delay actions (5 s)**, start an action, then click **Drop connection**. The action reports the lost connection. Click **Reconnect** to restore the simulated targets. |
| Logs | Open **Logs**, set **Log stream** to **100 rows / second**, and scroll back while new rows arrive. Try searching for `error` or jumping back to the latest rows. Pause the stream and click **Add 1,000 log rows** to test a repeatable burst. |
| Styles selection | Click **Inspect sample element** to open Styles. Expand the element summary to read its tag, ID, classes, and path. |
| Tweaks and Styles | The fixture starts with unsaved edits in both editors. In Tweaks, try the **Slow animations** toggle and change its target. Edit values and try saving or reverting them. The fixture stores changes in memory. |
| Layout and connection states | Choose a viewport size to resize the panel. Choose **Connected without targets**, **Connecting**, or **Disconnected** to see those states. |

**Reset scenario** restores the original controls, panel state, and fixture data.
Vite hot-updates the [shared panel](../../packages/devtools/src/panel/App.tsrx)
as you edit its components or styles.

For AppKit or a real app connection, run the macOS DevTools app and start the
target app's `xplat dev` session in a separate terminal. Build the DevTools
dependencies from the repository root before launching the app from source.

```sh
bun run turbo run build --filter=@octane-xplat/devtools
cd apps/devtools
bun run dev
```

## Try the floating DevTools prototype

Start the preview in its floating mode. Open `/floating.html` on the loopback
URL Vite prints.

```sh
bun run turbo run dev:web --filter=@octane-xplat/devtools-desktop -- --mode floating
```

Press **Alt+Shift+L** to open the preloaded panel for the simulated storefront.
Run **Refresh catalog**, then open **Tweaks** and click the **Accent** swatch.
The picker opens inside the floating panel’s shadow root. Use the chevron to
move the panel to the opposite edge and **X** to close it. **Alt+Shift+click**
the catalog card to reopen **Styles** for that element.

Run the smoke test against the preview while Vite is running.

```sh
node tools/web-verification/scripts/floating-devtools-smoke.mjs http://127.0.0.1:5173/floating.html
```

This prototype uses the preview’s simulated connection and the same shortcut
handler as `xplat dev web`. Live-project integration needs session-scoped
authorization for the embedded panel.
