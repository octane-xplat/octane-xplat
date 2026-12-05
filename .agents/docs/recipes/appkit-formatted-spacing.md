# Space formatted text on AppKit

ID: appkit-formatted-spacing
Targets: macos
Related APIs: formattedstring, span

## Starting point

A caption mixes spaced text and a span using its font's default spacing.

## Requirements

Apply letter spacing and paragraph line height to formatted AppKit text through
shared style props and resets.

## Acceptance criteria

- AC1: Finite numeric spacing inherits through logical runs, accepts negative values and permits zero/normal resets. Reject invalid authored values.
- AC2: Rich hosts pass computed spacing or inline fallback into composition. Removed overrides and reparented runs use the current ancestor.
- AC3: Nonzero spacing reaches native attributed runs; resets omit an explicit kern attribute. Distinguish source cases from CSS delivery, native shaping, measurement and pixel evidence.
- AC4: Rich paragraphs receive host computed line height with inline fallback. CSS multipliers resolve against the host font size, and normal/removal clears fixed paragraph metrics. The AppKit fixture checks a single-line frame.

## Documentation

- AC1: [Renderer contract and example](../../../docs/packages/package-macos-appkit.md#apply-stylesheets) and [authored source cases](../../../packages/macos-appkit/test/formatted-text.test.ts).
- AC2: The same [source cases](../../../packages/macos-appkit/test/formatted-text.test.ts) cover host defaults, removal and reparenting.
- AC3: [Target note](../exploration.md#operational-evidence) records the native attribute policy and exact deferred checks. No native glyph or layout result is claimed.

- AC4: [Line-height contract](../../../docs/app/styling.md#set-the-line-height-on-macos), [paragraph source cases](../../../packages/macos-appkit/test/formatted-text.test.ts), and [background layout regression](../../../tools/macos-verification/README.md#measure-label-line-height).
