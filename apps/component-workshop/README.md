# Public component workshop

This private app owns the browser catalog published at `/workshop/` on the docs site.
It reuses maintained Astryx sandbox examples through explicit imports and adds
focused examples where a suitable one does not exist. The sandbox retains the
upstream attribution and example implementation; the workshop owns its story metadata.

The workshop pins an exact commit from the [Astryx sandbox repository](https://github.com/octane-xplat/astryx-sandbox)
in `package.json`. To update the pin, select the commit for a sandbox tag,
regenerate `bun.lock`, and run the build, typecheck, and packaging check below.
The sandbox stories use this workspace's framework packages.

```sh
bun run turbo run build --filter=@octane-xplat/component-workshop
bun run turbo run typecheck --filter=@octane-xplat/component-workshop
bun run turbo run test:browser --filter=@octane-xplat/component-workshop
bun run turbo run test --filter=@octane-xplat/component-workshop
```

The packed-sandbox check packages the installed sandbox, resolves the stories'
sandbox example imports from the archive, and copies their referenced assets into an
isolated workshop directory. It checks package contents and exports; run the
build and browser test separately to check compilation and browser behavior.
The typecheck also follows the imported sandbox examples and runs in the PR
checks, catching type incompatibilities in those examples without a browser.

`componentId` in each story identifies the public component it demonstrates.
Import the maintained example in that story. The separate coverage check
compares story identities with UI root, Chat, Markdown, and publishable visual
leaf exports. Context objects, hooks, services, private packages,
and OS-authentic `ui/ios`/`ui/android` subpaths are outside this browser inventory.
The default **Components** tab leads with richer examples. Basic layout, type,
controls and supporting pieces use literal `gallery: { group: 'primitives' }`
metadata in their stories to appear in **Primitives**. Classification belongs to
the story, rather than a component-name heuristic in the shared gallery.

The browser provider imports UI `chrome.css` for component defaults. Frame and
inspector documents also load the sandbox's exported `styles.css` for body
fonts and `sb-*` example helpers; the gallery document keeps its own palette.
Keep those imports in the provider so static builds and development use the same
example styles. Import the sandbox stylesheet as CSS text (`?inline`) and
apply it inside preview documents: static Workshop HTML links every emitted CSS
asset, including styles from conditional imports.

Permission-, credential-, and ad-configuration-dependent entries remain visible
with prerequisite diagnostics and never activate from scrolling.

```sh
bun run turbo run test:coverage --filter=@octane-xplat/component-workshop
```

The docs build depends on this app, then assembles its output after the docs and
demo builds. Missing stories are reported by `test:coverage`. The published
workshop includes the stories available at build time. The build copies referenced
sandbox artwork from its public asset folder. Preview evidence covers the browser.

After publishing a preview, verify its source revision, asset routing and live
preview activation. Pass the deployed URL and its full source commit:

```sh
bun run turbo run verify:deployment --filter=@octane-xplat/component-workshop -- https://PREVIEW.pages.dev/workshop/ FULL_GIT_REVISION
```
