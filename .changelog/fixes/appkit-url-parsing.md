### Use URL.parse and URL.canParse on macOS

AppKit apps can now call `URL.parse()` and `URL.canParse()`. Both methods were previously missing and calls to them threw before the app could validate a link.

```js
const link = URL.parse('https://example.test/items/42')
const acceptsRelativeLink = URL.canParse('42', 'https://example.test/items/')
```

[Shared link validation](https://octane-xplat.goddardai.org/known-limits#parse-links-in-shared-code)
