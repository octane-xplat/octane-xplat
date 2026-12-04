---
release: tsrx-typegen
---

### Generate types when older TSRX declarations are present

Older files such as `Button.d.tsrx.ts` could trigger a “TypeScript emitted no declarations” error. Generation now emits `Button.d.ts` from `Button.tsrx` with the older file still present, and pack checks skip the older file when checking runtime exports.

```sh
tsrx-typegen --project tsconfig.types.json
```

[Declaration generation](https://octane-xplat.goddardai.org/package-tsrx-typegen#what-generation-writes-and-checks)
