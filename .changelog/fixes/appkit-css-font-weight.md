### Keep intermediate CSS font weights on macOS

AppKit now accepts CSS weights from 1 to 1000 in shared classes and inherited text styles. For example, `450` uses an exact registered face when available and selects Medium for the system font.

```css
.saved-list-footer {
  font-weight: 450;
}
```

[Choose AppKit fonts](https://octane-xplat.goddardai.org/packages/package-macos-appkit#choose-fonts)
