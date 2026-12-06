### Render intermediate system font weights on macOS

The macOS system font can now render weights like `650` between Semibold and Bold. This gives text and controls widths closer to Chromium when they use intermediate weights.

```css
.status-label {
  font-family: system-ui;
  font-weight: 650;
}
```

[Choose fonts on macOS](https://octane-xplat.goddardai.org/packages/package-macos-appkit#choose-fonts)
