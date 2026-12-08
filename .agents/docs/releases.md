# Changelog and releases

Paths in code spans refer to the repository root. Read this reference when its
subject applies to your task; [AGENTS.md](../../AGENTS.md) is the entry point.

Releases are automated through `.github/workflows/release.yml`,
`.github/workflows/release-pr.yml`, and `.github/workflows/stable.yml`:

| Track  | Evidence workflow                                                | Required coverage                                                                                                                                                                                            | Result                                                                                                                                       |
| ------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| CI     | `CI` (`ci.yml`), on `main` pushes                                | Repository integrity, web/mobile types, unit/object-driver and tooling tests, web/package builds, packed exports, adapter types, and one isolated packed web starter                       | A successful `main` run gates the docs deploy, the tsrx-typegen release, and lockstep stable publication for that exact revision.            |
| Stable | `Stable CI` (`stable.yml`), on the `release/lockstep` pull request | `test:packed` suites except the Web Host and Workshop browser suites, packed web starter install and compilation, and packed iOS and Android builds                                          | Passing lanes record tree-keyed evidence that qualifies the release PR's exact tree for publication under npm's `latest` tag.                 |
| Nightly | `release.yml`, daily schedule                                   | The newest successful `main` CI run, plus publishable changes (below) since the published nightly                                                                                                             | Publishes `0.0.0-nightly.g<sha7>` under npm's `nightly` tag and moves the `nightly` git tag and GitHub prerelease to the tested revision. |

The stable release flows through a bot-maintained pull request.
`release-pr.yml` rebuilds the draft `release/lockstep` PR from `main` after
every push: it resolves the next version, bumps package manifests, prepares
the release notes, and force-pushes the branch. Marking the PR ready for
review runs `Stable CI` on it; merging it lets `main` CI produce the release.
If the merged commit's tree already carried Stable CI evidence, publishing
starts immediately; otherwise `release.yml` runs the same lanes through
`workflow_call` on the merged commit first. The release is *pending* while its
tag or the tag's GitHub Release is missing — `release-pr.yml` neither rebuilds
nor reopens the release PR during either state. A tag without its release
means an unfinished publication, which the next green `main` CI run resumes.

Set the Actions repository variable `XPLAT_PAUSE_STABLE` to `true` before
a green `main` run if lockstep stable publication must wait. The release
workflow leaves the pending version in place and continues to accept nightly
dispatches. Start a fresh workflow run after changing the variable. Clear the
variable and dispatch the stable track when publication can resume.

The nightly decision compares the newest green `main` CI revision with the
published `@octane-xplat/ui` `nightly` dist-tag. It publishes only when no
published nightly exists, the published commit is unknown, or
`NIGHTLY_PATHS` — the lockstep publish paths plus `package.json`, `bunfig.toml`, and
`bun.lock` — changed since the published commit. An unchanged tree
publishes nothing. Nightlies do not commit to `main` or change `latest`, and
`tsrx-typegen` has no nightly channel.
The CI lint step reports Oxlint and TSRX diagnostics as advisory findings.
Recipe structure and documentation links run in the PR-only `repo-hygiene` job.

Stable releases stage the universal DevTools ZIP on the draft framework
release before building the macOS CLI payloads. The CLI pins the archive
SHA-256 and downloads it on the first native DevTools launch. The published
release remains the completion marker. On a retry, reuse the already uploaded
asset so published CLI binaries keep their original digest. Nightly DevTools
assets use a permanent `devtools-v<version>` prerelease per build. The moving
`nightly` release remains the channel entry point.

Release Git operations and PR writes require the `RELEASE_TOKEN` repository
secret. Create a fine-grained personal access token limited to
`octane-xplat/octane-xplat`, with **Contents: read/write**, **Pull requests:
read/write**, and **Workflows: read/write**, then store it using GitHub CLI's
hidden prompt:

```sh
gh secret set RELEASE_TOKEN --repo octane-xplat/octane-xplat
```

Every job that uses the token checks that the secret is present first. The
token maintains the release PR (push, create, edit — `GITHUB_TOKEN`-authored
events would not trigger the `pull_request` workflows that qualify the
branch), pushes the `vX.Y.Z` and moving `nightly` tags, and publishes the
stable release and nightly prerelease so their release events trigger CLI
executable builds. It also pushes the tsrx-typegen release commit to `main`
so CI and `release-pr.yml` run on it. Workflows persist it through checkout's `token:`
input. The default `GITHUB_TOKEN` cannot gain `workflows` permission through
YAML, and GitHub can reject tagging a tested commit that changes workflow
files. See
[GitHub's additional-permissions guidance](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token#granting-additional-permissions).
This credential is separate from npm's OIDC trusted publishing below.

Prepare packages to reproduce the consumer gates locally. The quick gate
installs real tarballs outside the workspace, checks their declarations with
plain TypeScript, and compiles the starter through Vite's development and
production paths. The native build-only gate enables the native platforms,
typechecks the starter, and compiles the selected target. `--no-build` reuses
prepared package outputs without running prepack hooks, so run `check:pack`
first:

```sh
bun run turbo run build:go --filter=@octane-xplat/cli
bun run build:packages
bun run check:pack
bun run turbo run test:packed --filter=@octane-xplat/updates
bun run check:consumer --no-build --quick
# Run each native build on a host with the matching SDK.
bun run check:consumer --no-build --native-build-only --native ios
bun run check:consumer --no-build --native-build-only --native android
```

The [manual test commands](testing.md#manual-end-to-end-checks) cover the
full app and library starter workflow, browser journeys, and device runtime.
For a stable release, the release owner records the commit, target, and
result of any manual checks in the release PR.

The Updates consumer check validates its bootstrap payload and six target
conditions. Its Node hook is outside the generic checker's paired
runtime/declaration contract, so fast CI keeps this test explicit.

The creator has a dedicated `pack:check` in the normal packed-artifact
gate. It packs `create-octane-xplat`, compares every starter patch file with
the CLI's canonical manifest, and checks both starter configurations and
generated default native references. Release jobs repeat it after aligning
versions, before tagging or publishing. Its `test:packed` also installs the
starter's
upstream dependencies plus optional patched packages with scripts disabled. It
checks locked patch registrations and repeats a frozen install; it does not qualify devices
or the framework runtime tarballs covered by the full consumer gate.

```sh
bun run turbo run pack:check test:packed --filter=create-octane-xplat
```

Checkout manifests retain the previous release number until the release PR
aligns them. A dependency upgrade after a release can therefore require patches
absent from that same numbered registry package. Compare the published creator's
compatibility manifest and patch tarball with the checkout before diagnosing
packaging drift. Registry consumers need a newly published lockstep version and
matching framework/catalog/config-dependency pins, followed by a regenerated
lockfile. Synchronizing local files does not update an existing registry version.

The release gate verifies `ci-evidence-<track>-<sha>` against GitHub's workflow
identity and latest job results; stable evidence is keyed by tree instead
(`ci-evidence-stable-<tree>`), recording both the tested sha and
`git rev-parse <sha>^{tree}` so a merge commit with an identical tree reuses
the pull request's qualification. Reruns retain earlier evidence artifacts. The verifier
selects the newest matching artifact within a run by GitHub creation time and
artifact ID, then checks its identity and results against GitHub's latest jobs.
New records also bind the run attempt. An expired, invalid, or failing newest
record cannot fall back to an older success. Verifying `stable` by tree searches the
release PR's completed runs. If evidence is absent or its run was cancelled,
the verifier returns `channel=none` and queues the inline `qualify` job. A
failed or missing required gate cannot promote to that track. Both tracks record automated
build, test, and packaging results. Browser and device runtime checks have
separate manual results.

For stable releases, `scripts/release-version.ts` infers the next version from
Conventional Commits. Separately, `scripts/release-notes.ts` assembles selected
Markdown notes into the root `CHANGELOG.md` and `FIXLOG.md`. `release-pr.yml`
aligns package and starter versions and prepares the logs on the release
branch; after the PR merges, `release.yml` tags `vX.Y.Z` on the tested
revision, publishes, creates a GitHub Release whose body links the release's
anchor on the docs changelog page, and queues the next release PR. Manual
`workflow_dispatch` on `release.yml` selects `track` (default `stable`) and
accepts an optional tsrx-typegen version override; it still requires evidence
for the exact revision. The lockstep version override lives on
`release-pr.yml`'s `version` dispatch input (`auto` returns to inference).
Publishing stays in `release.yml` for the existing npm trust binding. If
lockstep publication fails after tagging, the next green `main` CI run
resumes it from the tagged commit — **Re-run failed jobs** on the original
run also works. The same applies to a failed tsrx-typegen publish:
`release.yml`'s `tsrx-typegen-resume` job republishes the tagged version and
creates the missing GitHub Release before a new bump is cut.

Publishing is npm **trusted publishing** (OIDC, no tokens) — each package must
have `octane-xplat/octane-xplat` + `release.yml` configured on npmjs.com; a
preflight step checks every package before anything ships
(`scripts/check-trusted-publishers.ts`). Both release jobs cache successful
checks for 24 hours, scoped to the registry, repository, workflow ref, and job.
New packages and expired entries always contact npm. The cache stores package
names and timestamps, never tokens; npm still authorizes every actual publish.
A publisher removed during that window may pass preflight until its entry
expires. To force a fresh check inside an OIDC-enabled release job, unset the
cache path:

```sh
TRUSTED_PUBLISHERS_CACHE= node scripts/check-trusted-publishers.ts
```

## Repository installs and publication

Use Bun 1.4.4 with `bun install --frozen-lockfile`. Root `package.json`
owns catalogs and `bun.lock` records resolutions. `bun pm pack` creates
release tarballs; `scripts/publish-release.ts` uploads them with `npm publish`
using trusted publishing and provenance. It packs all missing versions before
uploading any and skips existing exact versions on retry. It preserves the
independent `tsrx-typegen` track and nightly dist-tag. npm is a release uploader;
repository installs and consumer qualification use Bun.

Release version changes must refresh `bun.lock` with
`bun install --lockfile-only --ignore-scripts`. The release PR and independent
typegen release commit that refreshed lockfile; nightlies refresh it in their
uncommitted publication checkout.

## CLI executables

`cli-executables.yml` builds the Go CLI on macOS and Linux arm64/x64 and
Windows x64, runs the `test:go-cli` contract check and `test:go-native-entry` packed
Bun/npm/pnpm installation gate on each host, then attaches
executables and SHA-256 checksums to published lockstep releases. Edits to the
moving nightly release refresh its assets. Manual dispatch retains artifacts
without uploading to a release. The normal checks job also runs the Linux
contract check, without a browser or device. `build:go` compiles for the
runner's platform; see
[executable packaging](toolchain.md#cli-runtime-and-executable-packaging)
and [consumer installation](../../docs/packages/package-cli.md#single-file-executable).

## Native CLI payloads

`xplat` is a native Go executable published inside `@octane-xplat/cli`. Its
postinstall (`install-native.mjs`) copies the matching image out of five
optional payload packages — `@octane-xplat/cli-native-darwin-arm64`,
`-darwin-x64`, `-linux-x64`, `-linux-arm64`, `-win32-x64` — pinned at the
lockstep version (`native-platforms.json` records each image's bytes and
SHA-256; the `bin/xplat.exe` slot contains a failing, shebang-free placeholder until then).
The `nim` channel is gone: the CLI and its payloads publish at the lockstep
version like every other package.

The publish jobs build the five core (CGO-off) binaries after versions are
final: `setup-go` reads `packages/cli/go/go.mod`, then
`GOOS=<os> GOARCH=<arch> XPLAT_GO_VERSION=<version> bun run turbo run build:go --filter=@octane-xplat/cli`
for each target into `research/go-cli`. `scripts/publish-release.ts
--native-dir research/go-cli` stages the layout through
`tools/cli-go/stage-release.mjs` (the same implementation the packaging gates
use), publishes the payloads first, then the CLI, then the rest.

Use the Turbo task for cross-builds too: its dependency on
`create-octane-xplat#build` prepares the Node compatibility export bundled by
the release-owned upgrade worker. A fresh install alone does not produce that
export.

Before the first automated release, create a minimal `0.0.1` stub and
configure the `release.yml` trusted publisher for each of the five payload
names (same bootstrap as any new publishable package, below);
`scripts/check-trusted-publishers.ts` already covers them in its default set.

## Add a publishable package

[`scripts/publishable.ts`](../../scripts/publishable.ts) discovers every
direct child of `packages/` with a `package.json` unless its manifest has
`"private": true`. New publishable packages join the lockstep release
automatically. Keep fixtures and private workspace tools private.
`tsrx-typegen` is listed in `LOCKSTEP_EXCLUDE` because it uses a separate
release track; another independent track also needs explicit release-script
and workflow configuration.

Set repository metadata in every publishable manifest. npm's provenance check
compares `repository.url` with the GitHub Actions source, so keep this URL exact
and retain the package's directory:

```json
{
  "repository": {
    "type": "git",
    "url": "https://github.com/octane-xplat/octane-xplat",
    "directory": "packages/<dir>"
  }
}
```

Replace `<dir>` with the package directory name. Do not use a `git+https` URL
or append `.git`.

Before the first automated release:

1. Publish a minimal `0.0.1` stub under the final npm package name. The stub
   should state that it has no supported API. npm requires the package to exist
   before `npm trust` can configure its publisher. This bootstrap publish is
   the only manual package version; later releases use the workflow below. For
   this one-time bootstrap only, publish the temporary stub directory with
   `npm publish <stub-dir> --access public`. Replace `<stub-dir>` with the path
   to the directory containing the stub's `package.json`.
2. Configure the `release.yml` trusted publisher for
   `octane-xplat/octane-xplat` with direct publish permission:

   ```sh
   npm trust github <package-name> --file release.yml \
     --repository octane-xplat/octane-xplat \
     --allow-publish --allow-stage-publish
   ```

   Replace `<package-name>` with the manifest's `name`. Confirm the entry with
   `npm trust list <package-name>`; the release preflight checks the same
   repository and workflow before publishing.

3. Add the package to `packages/create/template/package.json` only if newly
   scaffolded apps need it. Run `bun run sync:compatibility` after adding a
   lockstep package; its generated package-name list makes doctor/upgrade
   recognize it. The release bump regenerates framework/catalog/patch-config
   pins through the same compatibility manifest. External engine/tool pins
   change only when explicitly edited in that manifest — except
   `tsrx-typegen`, whose pin the release bump moves to the in-repo version
   once that version is published. Run
   `bun run check:compatibility` and `bun run check:patches` to check both outputs.
4. Reconcile the package's public setup and usage with its documentation, any
   affected recipes, and maintained examples. Run `bun run check:recipes` when
   user-facing workflows change.

Declare dependencies in the package manifest and verify the packed consumer
surface with `bun run check:consumer`. Do not hand-publish real releases or bump
package versions: CI builds, aligns lockstep versions, and publishes them.

`tsrx-typegen` releases on its own cadence with `tsrx-typegen-v*` tags. Only
`packages/tsrx-typegen/**` commits move its version. A green `main` CI run
publishes it immediately — it has no release PR and no nightly channel. Its
new release notes use the same root logs, under headings labeled
`tsrx-typegen` and its version. `packages/tsrx-typegen/CHANGELOG.md`
preserves its earlier published history.

The docs site deploys to Cloudflare Pages on every green `main` CI run
(`release.yml`'s `docs` job) — `llms.txt` regeneration is automatic. The
site's changelog page (`apps/docs/src/changelog.ts`) renders the root logs
with one section per release; each release heading carries a stable anchor
derived from its git tag with dots as dashes — `v0.19.0` → `#v0-19-0`,
`tsrx-typegen-v0.5.0` → `#tsrx-typegen-v0-5-0`. GitHub Releases link
`https://octane-xplat.goddardai.org/changelog#<anchor>` instead of embedding
the notes — full bodies exceed GitHub's 125 KB release-body limit — so the
page and its anchor scheme are release infrastructure; keep
`apps/docs/src/changelog-format.ts` deriving anchors from the tag.
Manual pre-release task that remains: re-verify `docs/testing/known-limits.md`
entries stamped older than the releasing version.

## Write a release note

Write for app builders deciding what is useful or what they need to change.
One file describes one meaningful user-facing change; several related commits
can share a file. Add the note in the same change as the implementation and
its documentation. Do not create a note just because a commit exists.

| Change | Pending file | Published destination |
| --- | --- | --- |
| Useful new feature or improvement | `.changelog/<short-description>.md` | `CHANGELOG.md` |
| Breaking public API change, including a removal | `.changelog/<short-description>.md` | `CHANGELOG.md` |
| User-facing bug fix for behavior a release already shipped | `.changelog/fixes/<short-description>.md` | `FIXLOG.md` |
| Fix for a bug introduced after the previous release, internal refactor, tests, CI, formatting, or routine dependency maintenance with no user-visible effect | No file | Neither log |

Log a fix only when the bug reached a tagged stable release of the same
stream (`v*` for lockstep, `tsrx-typegen-v*` for tsrx-typegen). A bug
introduced and fixed between releases never reached users, so the fix is
internal work. To check whether the commit that introduced the bug shipped,
run `git tag --contains <sha>` and look for a stable tag. Nightly
prereleases do not count: release notes serve readers comparing stable
versions.

A breaking fix belongs in the changelog with a clear **Breaking change**
label and the smallest useful migration example. Do not duplicate it in the
fixlog. Prefer outcomes such as “Keep your place when new messages arrive”
over implementation terms. State affected platforms when the difference
matters to the reader.

Every file's body begins with a level-three title and a short description.
Most packages use `lockstep`: they share one version, and a lockstep note
needs no YAML header. A `tsrx-typegen` note requires `release: tsrx-typegen`
in its header. For a change spanning both release streams, write a separate
file for each stream so either can publish independently. Choose a descriptive
filename that does not collide with another pending note; do not include an
anticipated version or date.

An optional YAML header accepts only `release` and `hype`. Set `hype` to an
integer from 0 (boring) to 100 (banger) to put more exciting changes first;
omitting it means 50. This lockstep note sorts ahead of notes scored below 90:

```md
---
hype: 90
---

### Build native desktop apps

Create desktop apps with shared components.
```

For an independent note, combine the fields in the same header:

```md
---
release: tsrx-typegen
hype: 75
---

### Generate declarations for more exports

Publish typed libraries with fewer manual declarations.
```

Score reader excitement, not bug severity or migration urgency. Use the scale
roughly: 0 for housekeeping-level interest, 25 for a small improvement, 50 for
a useful everyday change, 75 for a major capability or widely felt fix, and
100 for a release-defining change. Scores affect only ordering within each
release and log; they do not affect release selection or version bumps.

This is a format example for a hypothetical button fix, not a pending release
announcement. Save a real fix in `.changelog/fixes/disabled-save-button.md`:

````md
### Keep disabled buttons inactive

Disabled buttons no longer start their action when pressed.

```tsx
import { Button } from '@octane-xplat/ui'

export function SaveButton() {
  return <Button label="Save" isDisabled onPress={() => console.log('Saved')} />
}
```

[Button documentation](https://octane-xplat.goddardai.org/components#inputs)
````

For an API addition, change, or fix, include one or more minimal, valid usage
snippets that demonstrate the added or corrected behavior. APIs include
components, props, functions, types, commands, and configuration. For a fix,
state the previous symptom and the corrected result; for a breaking change,
show the replacement or a small before/after example. Validate the snippet
against the affected API. A purely visible fix with no API change can use a
short explanation without code.

Link to the official documentation for the affected feature, preferably its
specific section. Use absolute HTTPS links so notes work in both root logs
and the site's changelog page. Prefer the Xplat docs site; use the official
repository documentation or an upstream project's official docs when that is the
canonical source. Check published page URLs against the site's `llms.txt`;
they do not necessarily match the source file's directory. Update the docs
in the same change if they do not yet cover
the behavior. Keep full explanations, option lists, and tutorials in those
docs; the release note needs only the basic explanation and useful snippet.

Use short, concrete titles and paragraphs. Avoid jargon where plain words
work, and explain necessary technical language in context. Keep project-specific
definitions in the topic that owns the behavior, following the
[terminology guidance](documentation.md#terminology), and link directly to
that documentation. The note and its title should make sense without requiring
a separate terminology lookup.

Validate pending files and preview one release without editing the logs:

```sh
bun run check:changelog
node scripts/release-notes.ts preview lockstep 0.18.0
node scripts/release-notes.ts preview tsrx-typegen 0.3.0
```

The versions above are preview examples. The checker validates file headers,
release names, title structure, and closed code fences; authors and reviewers
must still check user relevance, snippet correctness, documentation links, and
plain language. It does not require an entry for every commit or guess whether
a change affects an API.

## Assemble notes at release time

Only versioned releases consume pending files. The release script groups the
selected stream's files by features and fixes, sorts by descending `hype`
(default 50) with filename order breaking ties, removes the YAML headers,
and prepends a dated, linked release heading
to each nonempty destination. Entry bodies, including snippets and links, are
preserved. Empty categories add no heading; a release without notes can still
ship — its changelog page section just stays empty.

For example, CI prepares one selected release with:

```sh
node scripts/release-notes.ts prepare lockstep 0.18.0
```

This writes `.release-notes.md` — the release PR body source — updates the
relevant root logs, and deletes only that stream's consumed files. For the
lockstep stream these edits happen on the release PR branch; for tsrx-typegen
they happen in the release job's own commit. Do not run `prepare` during feature/fix work;
use `preview`. Existing published history stays intact, including fixes in
older combined changelogs. Nightlies neither consume files nor update the logs.

The tsrx-typegen release commit pushes straight to `main` — it is the only
release job that still commits there. Before editing the shared logs it
fast-forwards over preceding release-bot commits only; an intervening
ordinary commit skips the job instead of failing, because the newer CI run
will release that revision instead. A repeated version already recorded in a
log is rejected before any file is consumed.

## Version policy

Conventional Commits determine versions independently of pending notes.
Inference uses the latest reachable version tag for the selected stream and
only its package paths. The lockstep paths are `packages/**`, excluding
`app`, `demos`, `media-probe`, `typegen-fixture`, and `tsrx-typegen`.

| Commit | Version effect |
| --- | --- |
| `feat:` | Minor bump, such as `0.17.1` to `0.18.0` |
| `fix:`, `perf:`, `refactor:`, `revert:` | Patch bump, such as `0.17.1` to `0.17.2` |
| `!` after the type/scope, or a `BREAKING CHANGE:` / `BREAKING-CHANGE:` footer | Minor while below `1.0.0`; major from `1.0.0` onward |
| `docs:`, `doc:`, `test:`, `chore:`, `ci:`, `build:`, `style:` | No bump unless marked breaking |
| Other conventional types | No bump unless marked breaking |
| Any commit scoped `(ci)`, or a non-conventional message | No bump |

The largest applicable bump wins. A stream with no previous version starts at
`0.1.0` when an eligible commit exists. No eligible commits means no automatic
versioned release. Editing a pending note alone does not trigger a release.
Manual version overrides remain available, including prereleases; an existing
tag is skipped. Set the lockstep override through `gh workflow run
release-pr.yml -f version=<x.y.z>` (`-f version=auto` returns to inference);
set the tsrx-typegen override through `release.yml`'s `typegen_version`
dispatch input.

Check version selection without publishing, and run the tooling regressions:

```sh
node scripts/release-version.ts lockstep
bun run turbo run test:release --filter=//
```

The experimental GTK renderer has a package-specific [readiness audit and exact
credentialed bootstrap procedure](notes/linux-gtk-release.md). Its production
feasibility gate remains separate from package publication.
