### Size list items with percentage widths on macOS

A `ListItem` directly inside a `List` now resolves a percentage `max-width` against the list's inner width on macOS. End-aligned rows stay inside the list and text wraps at the resulting width, including inside a vertical `ScrollableArea`.

```css
.message-row {
  max-width: 94%;
}
```

[Reusable rows](https://octane-xplat.goddardai.org/primitives#reusable-rows)
