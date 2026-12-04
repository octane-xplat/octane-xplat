# tsrx-typegen

> Generate consumer-ready TypeScript declarations for TSRX libraries

Generate `.d.ts` declaration files for packages that export `.tsrx` modules.
Use it when publishing an Octane/tsrx component package: it includes TypeScript 5.9
and a TSRX checker adapter for declaration generation, loads the package's target compiler,
and rewrites source-extension
imports in the emitted declarations to JavaScript module specifiers.

Generation emits each file independently under `isolatedDeclarations`
(TypeScript ≥ 5.5) rather than building a type-checking program — it reports
missing annotations as `error TS9xxx` diagnostics, not type errors. Every
exported function, method, variable, and object literal with shorthand
properties needs an explicit type annotation; annotate tsrx template
components on the signature:

```tsrx
/** @jsxImportSource @octane-xplat/jsx */
import type { JSX } from '@octane-xplat/jsx/jsx-runtime'
export function Button(props: ButtonProps): JSX.Element @{
  // ...
}
```

Keep type checking in your separate `typecheck` task, and enable
`isolatedDeclarations` in the typegen tsconfig so that task reports missing
annotations in your editor too. If some sources cannot carry annotations, such
as vendored files, leave the flag off and map their generated output to a
handwritten declaration through `overrides`, described below; tsrx-typegen
still applies `isolatedDeclarations` itself.

Install `tsrx-typegen` as a development tool, then run it against a named
target. Its classic compiler dependencies are internal, so the project can use
TypeScript 7.1 for checking. Keep your target compiler, such as Octane, installed
in the project:

```sh
bun add -D tsrx-typegen
bun run tsrx-typegen --target octane          # generate declarations
bun run tsrx-typegen --target octane --check  # verify output is fresh
bun run tsrx-typegen --pack-check             # validate the packed tarball
```

Each target in `tsrx-typegen.json` names its renderer, project config,
declaration output directory, and public subpaths:

```json
{
  "targets": {
    "octane": {
      "renderer": "octane",
      "project": "tsconfig.types.json",
      "outDir": "types/generated",
      "entrypoints": {
        ".": {
          "source": "src/index.ts"
        }
      }
    }
  }
}
```

The entrypoint takes its runtime and declaration paths from the package's
effective export map. Use `runtime` or `types` in the entrypoint when it needs a
subset of the exported paths.

```json
{
  "exports": {
    ".": {
      "types": "./types/generated/index.d.ts",
      "default": "./src/index.ts"
    }
  }
}
```

The project config selects source variants and enables `declaration`,
`emitDeclarationOnly`, and `noEmit: false`. The target's `renderer` is checked
against `compilerOptions.jsxImportSource` when TypeScript sets it; the project
config continues to select the actual tsrx compiler and platform. `--project`
selects the target whose project path matches; `--target` selects a named
target directly.

For a complete component/package/app workflow, start with
[Publish a reusable component library](../app/component-libraries.md).
This page owns generator configuration and checks.


[Generated API reference](https://octane-xplat.goddardai.org/api-tsrx-typegen).

## What generation writes and checks

Generation writes only TypeScript declaration files under the config's
`outDir` and records which files it owns in `.tsrx-typegen-manifest.json`.
Local `.d.ts`, `.d.mts`, and `.d.cts` files included by the project under
`rootDir` are copied beside emitted declarations, with the same import
rewriting and freshness checks. An older declaration such as
`Button.d.tsrx.ts` can sit beside `Button.tsrx` while generation writes
`Button.d.ts` from the TSRX source.
Check mode emits to a temporary directory and compares the result with those
owned files. It reports missing or stale output, unresolved `.tsrx`
references, and code export paths without declaration targets. It refuses to
overwrite an unmanaged declaration and removes stale files only when the
manifest says it owns them. Same-name sources such as `Button.ts` and
`Button.tsrx` need separate target configs or an explicit declaration
override. Case-only source renames replace the prior manifest-owned
declaration, including on case-insensitive filesystems; manual declarations
remain protected.

Treat the output directory, including its ownership manifest, as generated
build artifacts: ignore it in Git, formatting, and linting. Keep handwritten
declarations and override sources outside that directory. Include the output
directory in the package's `files` list so ignored declarations still ship in
the tarball. Generate before local consumer typechecks, and regenerate in
`prepack` before validating the package. Workspaces that resolve generated
types directly also need generation during setup and refreshes during
development; this repository's workflow is documented in
[Develop against generated declarations](https://github.com/octane-xplat/octane-xplat/blob/main/.agents/docs/notes/toolchain-notes.md#develop-against-generated-declarations).

### Recovering pre-manifest output on upgrade

A directory generated before the ownership manifest existed contains no
recorded file list, so every declaration in it is unmanaged. On the first
generation after upgrading such a checkout, the refusal above fires for the
old files — that refusal is protecting potentially unmanaged output. To
recover, preserve the ignored output directory outside the package and
regenerate; generation rewrites every declaration and records a fresh
manifest:

```sh
mv types/generated /tmp/my-package-types-backup
bun run typegen
```

Once the regenerated output is verified, the preserved directory can be
deleted. Upgrades that already carry a manifest need no recovery — owned
files are overwritten and stale ones removed automatically.

## Overrides and import rewriting

Keep exceptional signatures in handwritten declaration sources outside the
generated directory, then map their generated output path explicitly:

```json
{
  "overrides": {
    "Button.d.ts": "types/overrides/Button.d.ts"
  }
}
```

The override source is copied to the generated output and tracked by the
manifest; check mode detects edits to either the source mapping or generated
copy. Override declarations must use publishable module specifiers and may not
reference `.tsrx` files.

Relative imports between generated declarations receive runtime extensions
from the source map, including extensionless imports. This supports NodeNext
consumers as well as bundler resolution without requiring
`allowArbitraryExtensions`. A plain TypeScript consumer then imports the
package normally:

```ts
import { Button } from 'my-component-library'
```

The `.js` specifiers inside declarations resolve to sibling `.d.ts` files
through TypeScript's extension substitution. They do not require a JavaScript
package build. Keep runtime exports pointed at authored source and type exports
pointed at declarations:

```json
{
  "exports": {
    ".": {
      "types": "./types/generated/index.d.ts",
      "default": "./src/index.ts"
    },
    "./*": {
      "types": "./types/generated/*.d.ts",
      "default": "./src/*"
    }
  },
  "files": ["src", "types"]
}
```

Keep wildcard runtime targets extensionless so the app bundler can select
`.web.ts`, `.ios.ts`, or `.web.tsrx` siblings. A wildcard `runtime` pattern
also widens the emit set: every shipped source file the pattern captures
generates a declaration, including modules no entrypoint imports. A platform
variant of an unsuffixed sibling (for example `billing.macos.ts` next to
`billing.ts`) is an implementation file, never emits its own declaration,
and its wildcard subpath is not checked for one — declarations always come
from the unsuffixed contract. A platform-only file with no unsuffixed
sibling stays in the emit set and declares its own subpath.

Use separate target records and project configs when public signatures differ.
Each config must select the source variants exposed by its runtime exports.
`runtime` records the published runtime path or condition map, while `types`
records the declaration path. The CLI does not edit `package.json`; export
maps remain package-owned. The default source-extension mapping is `.tsrx`,
`.tsx`, and `.ts` to `.js`, with `.mts` to `.mjs` and `.cts` to `.cjs`.
Packages with another runtime layout can override these mappings in
`sourceExtensions` at the target or root level:

```json
{
  "sourceExtensions": { ".tsrx": ".js", ".mts": ".mjs", ".cts": ".cjs" }
}
```

## Publish checks

Use `--pack-check` before publishing. It checks every configured target unless
`--target` narrows the selection, packs a temporary tarball with lifecycle
scripts disabled, and verifies that package and `publishConfig` export paths
exist in the tarball. It also compares runtime and declaration value exports
and checks that relative declaration references resolve to declarations inside
the package and bare package imports are declared dependencies or peers. The
command needs the system `tar` utility and uses pnpm when declared in
`package.json` or Bun by default. Keep a plain TypeScript consumer test for
the module-resolution modes and public prop contracts your package supports.

The checker requires paired runtime and type exports. Pure type-only export
maps and mixed Node tooling exports without type entries need separate
package-specific validation.

```sh
bun run tsrx-typegen --pack-check
```

A target with `"emit": false` exists only to drive packed-package
verification. Packages whose declarations are handwritten or produced by
another tool declare one so `--pack-check` skips generation and freshness
checks for it and only validates the packed package. Such targets cannot be
selected for generation; a plain `--target` run against them fails. Every code
export path still needs a `types` condition — pointing at a `.d.ts` file or,
for source-published packages, the `.ts` source itself.

```json
{
  "targets": {
    "manual": {
      "emit": false,
      "renderer": "octane",
      "project": "tsconfig.types.json",
      "outDir": "types/generated",
      "entrypoints": {
        ".": {
          "source": "src/index.ts",
          "runtime": "./src/index.ts",
          "types": "./types/index.d.ts"
        }
      }
    }
  }
}
```

Run the same gate from `prepack` so `bun pm pack` and publication share it:

```json
{
  "scripts": {
    "typegen": "tsrx-typegen --target octane",
    "prepack": "bun run typegen && tsrx-typegen --pack-check"
  }
}
```

When run from a package root that has `tsrx-typegen.json`, `xplat doctor`
delegates to `tsrx-typegen --pack-check` and returns a failing exit status if
that declaration gate fails.

```sh
bun run xplat doctor
```

## Backend and inference

The emit backend is native TypeScript 7.1 run through the project's content
mappers (`tsc --runExternalCode --noCheck`). Emit-only runs keep type errors
in `typecheck` tasks; the project's own `isolatedDeclarations` setting
applies — the tool no longer forces it.

This tool preserves TypeScript's declaration inference. Keep exported helpers,
generic signatures, overloads, and compound members explicit in source when
inference does not preserve the intended package contract. Always check the
packed package with a plain TypeScript consumer; generated declarations may
still express a different contract even when their paths and exports are
valid. Use explicit overrides for exceptional signatures and keep those
overrides outside the generated output directory.

```ts
// Source of your component package; use an explicit return type for helpers.
export function formatCount(count: number): string {
  return `${count} packed`
}
```
