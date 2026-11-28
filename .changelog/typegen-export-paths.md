---
release: tsrx-typegen
---

### Reuse package export paths for declaration generation

Keep the source that owns a declaration in `tsrx-typegen.json`. Typegen can read its runtime and type paths from `package.json`, so an export path change stays in one file.

```json
{
  ".": { "source": "src/index.ts" }
}
```

[Configure declaration entrypoints](https://octane-xplat.goddardai.org/package-tsrx-typegen).
