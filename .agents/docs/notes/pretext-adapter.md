# Pretext adapter

`@chenglou/pretext@1.0.0` looks for `OffscreenCanvas`, then a document canvas, and throws if neither can create a 2D context. Its documented non-browser adapter surface is a global `OffscreenCanvas` whose 2D context accepts `font` and returns a finite `measureText(text).width`. The Xplat package installs that small surface from each native platform leaf and delegates text widths to the platform font engine; web keeps the browser canvas.

This is source and API evidence from the pinned Pretext package, not runtime evidence for all six targets. Pretext applies its own line-breaking rules using measured widths. Native fonts, fallback, shaping, and weight selection can differ from browser Canvas; rendering the lines returned by `layoutWithLines()` avoids asking a second engine to choose line breaks. Recheck the upstream context contract and all platform leaves when upgrading Pretext.

On NativeScript mobile, Pretext 1.0.0 uses the FormatJS 12.3.0 JavaScript segmenter. The Thai sample `ภาษาไทยไม่มีช่องว่าง` produced clusters inside dictionary words. Check actual line breaks before relying on Thai word boundaries. See the [public segmentation example](../../../docs/packages/package-pretext.md#font-strings-and-language-segmentation).

Keep the `native` export condition before the generic `browser` condition in both package entry points. NativeScript's Vite build can match both conditions. The browser-first order selected `dist/index.web.js` in a packed Android starter and failed the platform boundary check. Verify resolution with both conditions active, then use the packed native starter build to check the full import graph.

Pretext 1.0 also calls `atob` to unpack its line-breaking tables on first use. The AppKit JavaScriptCore host returned `undefined` from the decoder, and `prepareWithSegments()` failed in `unpackTable()`. The native adapter keeps a working host decoder or installs a JavaScript implementation. Keep that check beside the measurement context setup. The macOS adapter ships JavaScript and uses the host's existing AppKit link and metadata for all its calls.

`BalancedText` loads this adapter on native when mounted. The component measures the available width and chooses better line breaks while retaining the measured line count. On native it uses the first font family from the theme for measurement and rendering. Keep the GTK entries under `.gtk` so the Linux platform boundary selects the Pango implementation. Browser builds use CSS text balancing through the web leaf.

Upstream sources: [Pretext README](https://github.com/chenglou/pretext/blob/main/README.md#caveats), [`createContext()` in v1.0.0](https://github.com/chenglou/pretext/blob/v1.0.0/src/measurement.ts).
