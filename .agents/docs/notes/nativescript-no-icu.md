# NativeScript runtimes: V8 without ICU

The embedded V8 in both NativeScript runtimes is built without ICU. Every
`\p{…}`/`\P{…}` regex escape is a `SyntaxError`, `Intl` is undefined, and
`String.prototype.normalize` is a no-op.

- **Owner**: NativeScript runtimes — `@nativescript/ios@9.1.0` (v8ios engine),
  `@nativescript/android@9.1.1` (`version_info.v8` = `14.9.207.39`, stated in
  the package's own `package.json`).
- **Runtime evidence** (2026-10-21): `research/probes/no-icu-regex.ts`
  (gitignored) run on an Android OnePlus CPH2551 (`905d3a9e`) and an iPad Air
  13-inch (M4) simulator; results recorded in
  `research/probes/no-icu-regex.{android,ios}.json`. Measured, identical on
  both platforms:
  - `\p{XID_Start}`, `\p{XID_Continue}`, `\p{ID_Start}`, `\p{L}`,
    `\p{Script=Latin}` — all `SyntaxError: Invalid regular expression: …
    Invalid property name`.
  - A regex *literal* inside a never-called function still fails — the
    rejection happens at parse time, so one literal poisons its whole module.
  - `typeof Intl` → `undefined`; `'é'.normalize('NFD').length` → `1`.
  - ASCII classes, explicit astral ranges (`\u{…}`), and lookbehind work.
- **Consequence**: any dependency that declares a `\p{…}` regex literal at
  module scope kills the bundle at boot on iOS and Android. Rewriting to
  `\p{ID_Start}` or `\p{L}` does **not** help — every property escape is
  rejected, not just XID. Safe patterns: `new RegExp` built inside try/catch
  with an ASCII/explicit-range fallback, or explicit code-point ranges.

## Current local workarounds

| Surface                                                           | Workaround                                                                                                                                      | Status / removal condition                                                                                              |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| All native apps (iOS/Android/Windows) via `native`            | Babel `@babel/plugin-transform-unicode-property-regex` + `unicode-sets` compiles the escapes away at bundle/transform time (`packages/cli/src/native-regex.ts`, registered in `native`): production `transform`, dev per-module `/ns/m` serving, and an `optimizeDeps.rolldownOptions` twin. Upstream `ns-vendor-unicode-regex` already covers node_modules `.js` inside the dev-server esbuild passes (core/deps/vendor bundles) — the dev pass was never the gap; the removed patches existed because production bundles had no coverage. Replaced the `linkifyjs`/`@lexical/link`/`shaders` patches and the workshop/visual copies | Applied at build/dev-transform time. Runtime-verified 2026-10-27: production `ns build ios` (bundles `linkifyjs`, `@lexical/link`, `shaders`) boots on the iPhone 18 Pro simulator (`@nativescript/ios` 9.1.0); Android not yet re-run. Limit: literals, constant-string `new RegExp`, and static escapes in `u`-flag template patterns are covered — runtime-built patterns still throw; needed while NS runtimes lack ICU |
| `Intl` gap — `MotionPatterns` (`packages/demos/src/MotionPatterns.tsrx`) formatted totals with a module-scope `Intl.NumberFormat`, which killed Android/iOS dev boot | Replaced with fixed en-US digit grouping (regex, no `Intl`), identical output on every platform | Applied; revisit locale-aware grouping only when NS runtimes ship ICU                                                     |
| `Intl` gap — table sorting (`packages/ui/src/table/use-table-sortable-state.ts`) built a module-scope `Intl.Collator`, which killed iOS boot for any app bundling `@octane-xplat/ui` | Collator is created lazily when `Intl` exists; without it, string sorting falls back to an ICU-free natural-order compare (digit runs compare numerically, other text case-insensitively with a lowercase-first tie-break) | Applied; native sort order is not locale-aware — drop the fallback when NS runtimes ship ICU |


## Notes

- `@nativescript/ios` 9.1.0 runs the same V8 engine (`v8ios.xcodeproj` in the
  package), which is why iOS measurements match Android exactly — do not
  assume JavaScriptCore semantics on iOS.
- The `native` transform compiles literals, constant-string
  `new RegExp(pattern, flags-with-u|v)` calls, and `\p{…}` escapes embedded in
  template-literal patterns. Truly dynamic patterns (e.g.
  `new RegExp(userInput)`) are not covered — they still throw on device.

The isolated mobile probe also pulls the Unicode regex transform from the native
preset because its case bundle is built separately from the installed host.
The Android MetalFx probe exposed the gap with `@chenglou/pretext` 1.0.0's
combining-mark regex, which the ICU-free engine rejected before mounting.
See the [probe configuration](../../../tools/probe/native-case.config.ts)
and [bundling test](../../../tools/probe/cli.test.mts).

## Direct FormatJS imports still require global Intl

The proposed direct-import integration is blocked with the versions below.
Importing a constructor instead of its `polyfill` entry does not make it
independent of global `Intl`. Do not add these dependencies to UI on the
assumption that regular imports alone solve the NativeScript gap without
mutating globals.

On 2026-10-28, an isolated Node 26.12.0 probe deleted `globalThis.Intl` before
importing each package in a fresh process. Imports completed, but constructor
use failed as follows:

| Package (`@formatjs/` prefix) | Version | Result |
| --- | --- | --- |
| `intl-locale` | 5.3.12 | `ReferenceError: Intl is not defined` |
| `intl-pluralrules` | 6.3.16 | Same |
| `intl-numberformat` | 9.4.3 | Same |
| `intl-datetimeformat` | 7.8.2 | Same |
| `intl-relativetimeformat` | 12.3.16 | Same |
| `intl-listformat` | 8.3.15 | Same |
| `intl-segmenter` | 12.2.15 | Same |
| `intl-collator` | 0.2.9 | Creates global `Intl`, then throws `TypeError: Intl.getCanonicalLocales is not a function` |

Minimal reproduction in an isolated process with NumberFormat 9.4.3 installed:

```js
Reflect.deleteProperty(globalThis, 'Intl')
const { NumberFormat } = await import('@formatjs/intl-numberformat')
new NumberFormat('en').format(1234.5)
// ReferenceError: Intl is not defined (CanonicalizeLocaleList)
```

Upstream's [CanonicalizeLocaleList implementation](https://github.com/formatjs/formatjs/blob/main/packages/ecma402-abstract/CanonicalizeLocaleList.ts)
calls global `Intl.getCanonicalLocales`. Collator's
[core module](https://github.com/formatjs/formatjs/blob/main/packages/intl-collator/core.ts)
calls `ensureIntl()` at module scope, including through its regular export.
Locale data was not installed in this probe: the observed global prerequisite
failure precedes successful formatting, and is sufficient to reject the
unmodified direct-import design. This does not establish that supplying only
`getCanonicalLocales` would be sufficient.

Local evidence: `research/formatjs-direct/probe.mjs`, its pinned package/lock
files, and `results.log` (temporary, gitignored). Run from that directory with
`turbo run probe --filter=//`. The diagnostic task catches and prints each
constructor error; its exit status means the diagnostic ran, not that FormatJS
works. This is Node runtime evidence with the global removed, not a device
runtime test or a full emulation of NativeScript's ICU-free engine. No iOS,
Android, or macOS runtime qualification or consumer bundle measurements were
performed for this proposal.

No production dependency or formatting behavior changed. Revisit when the
selected implementations can receive their prerequisites and locale data
without global registration, or when the integration constraints change.


## Leaf-owned Intl initialization

NativeScript mobile implementations initialize the APIs owned by each feature:

| Leaf | Installed APIs (including prerequisites) |
| --- | --- |
| Lingui | getCanonicalLocales, Locale, PluralRules, NumberFormat, DateTimeFormat, ListFormat, Collator |
| RollingText | getCanonicalLocales, Locale, Segmenter |
| Motion's internal text-morph semantics | getCanonicalLocales, Locale, Segmenter |
| UI | None; checks individual capabilities and preserves documented fallbacks |

`src/intl.mobile.ts` owns each leaf's guarded `/polyfill.js` imports;
`src/intl.ts` is empty on other targets. The consuming module imports the
unsuffixed initializer before using Intl. Motion's internal semantics are not
exported as a runtime component, so an ordinary Motion import does not initialize
Segmenter. These dependencies do not make Intl a UI or CLI responsibility.

Lingui owns only its message engine's number/date/plural APIs and its hooks'
list/collation APIs. It neither installs nor depends on RelativeTimeFormat or
Segmenter. Source evidence: Lingui 6.8.0 `packages/core/src/formats.ts` and
`interpolate.ts`; Xplat's `packages/lingui/src/hooks.ts`. The data generator
exposes locale and time-zone entries, not a catalog of API installers. English
is included; apps select additional language data before activating catalogs.
DateTimeFormat still defaults to UTC unless a time zone is explicitly passed.
See [native formatting data](../../../docs/app/localization.md#native-formatting-data).

Guarded imports intentionally mutate global Intl (and applicable formatting
prototype methods). They preserve capable implementations, but may replace
incomplete ones. Locale 5.3.12's feature checks replace Node 26.12.0's Locale;
module deduplication and complete locale initialization matter when composing
leaves. Keep the common FormatJS versions aligned when upgrading.

The maintained `tests/intl.mts` in each leaf builds its consuming module and
runs it with Intl absent in a fresh Node process. It checks independence and
excluded APIs; web bundle checks ensure no FormatJS modules are included.
Lingui also covers partial Intl, regional data fallback, named time zones, and
a packed consumer with only transitive FormatJS dependencies. UI tests cover
absent/partial Intl and capabilities installed later. Production bundle checks
for Text, Table and Timestamp contain no FormatJS.

Measured Lingui native ES library output: 8,566,791 uncompressed JavaScript
bytes, predominantly Collator's embedded data. This is a bundle measurement,
not installed size, startup timing, or an engine conformance claim. Runtime
probe evidence is recorded separately below. The independent no-op
String.prototype.normalize limitation remains unresolved.

On 2026-10-28, the combined `research/probes/leaf-intl.case.ts` probe
(temporary, gitignored) passed eight assertions on Chromium, the NativeScript
iOS 9.1.0 simulator, and the macOS host: Lingui number/date formatting,
plural/list/collation, named time zones, RollingText graphemes, and Motion's
internal segmentation. The iOS Intl keys contained the two leaves' combined
requirements and no RelativeTimeFormat. These are runtime API checks, not
rendering, startup-performance, or full locale conformance tests. Android was
not run because no authorized device was available.