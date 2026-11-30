### Use platform blocks for browser-only CSS

**Breaking change.** The `xplat-web-only:start` and `xplat-web-only:end` comments no longer exclude rules from native builds. Wrap those rules in an `@platform web` block in shared stylesheets.

```css
@platform web {
  .card {
    cursor: pointer;
  }
}
```

See [styling one platform](https://octane-xplat.goddardai.org/app/styling#style-one-platform).
