### Keep a section footer visible while scrolling on macOS

Use the same sticky footer stylesheet on web and macOS. The footer keeps its slot in the section while its controls move with it inside the scroll viewport.

```css
.saved-list-footer {
  position: sticky;
  inset-block-end: 10px;
}
```

See [sticky section footers](https://octane-xplat.goddardai.org/primitives#keep-a-section-footer-visible-while-scrolling).
