# Documentation recipes

Recipes specify what documentation must enable an app developer to accomplish.
They are internal task specifications, not tutorials or a public feature list.
Recipes retain complex workflows that span packages, platforms, or lifecycle steps.
Focused guides and walkthroughs own smaller feature examples.

## Find or add a recipe

Start from the developer's outcome and search the recipe titles and related API
names. Add a recipe for a complex workflow that spans packages, platforms, or
lifecycle steps. Extend an existing recipe when the outcome stays the same.
Pure refactors ordinarily need no recipe change.

Workflows:

- [Find AppKit-specific workflow recipes](../appkit-recipe-index.md)

- [Compile Tailwind utilities through Xplat](tailwind-css.md)

- [Lint and format app source](source-quality.md)
- [Keep framework dependencies compatible](framework-upgrades.md)

- [Develop a component in the workshop](component-workshop.md)

- [Try a shared docs demo](docs-demos.md)

- [Publish a Web app](web-deployment.md)
- [Release an iOS or Android app](native-release.md)
- [Serve Web routes as HTML](web-rendering.md)

- [Access and compose component refs](component-refs.md)

- [Test mobile journeys with Maestro](mobile-e2e.md)
- [Run and extend the starter's automated tests](app-testing.md)
- [Test components on a device with Vitest](on-device-unit-tests.md)

- [Check stable controls with an optional coding-agent tool](agent-ui-checks.md)
- [Qualify a consumer app through development MCP](mcp-consumer-workflow.md)
- [Edit running-app values and styles from devtools](live-tweaks.md)
- [Slow down motion in a running app](motion-speed.md)
- [Read development diagnostics](development-logs.md)
- [Diagnose a production error](production-errors.md)

- [Probe one platform case](probe-platform-case.md)

- [Animate route changes](route-transitions.md)
- [Animate shared components](component-motion.md)
- [Animate a view through a ref](imperative-animation.md)
- [Settle a dragged value with a spring](gesture-motion.md)
- [Compose motion patterns](motion-patterns.md)
- [Recreate fancy components](fancy-components.md)
- [Fetch remote data in a screen](fetch-remote-data.md)
- [Keep a screen awake during an activity](keep-awake.md)
- [Add advanced haptics](advanced-haptics.md)
- [Add UI sound effects](ui-sounds.md)
- [Add long-form audio playback](audio-playback.md)
- [Keep an illustration when Canvas drawing is unavailable](canvas-fallback.md)
- [Give a control an animated metal ring](metal-fx.md)
- [Draw a browser shader with vgpu](vgpu.md)

- [Produce a transformed image file](image-manipulation.md)
- [Hash and encrypt app-owned bytes](crypto.md)
- [Print a document and own its PDF file](print-pdf.md)
- [Keep JavaScript updates compatible with native binaries](native-compatibility.md)
- [Keep the phone launch screen until startup is ready](splash-screen.md)
- [Collect a guest payment with Stripe](stripe-checkout.md)
- [Convert a GIF attachment to video](gif-to-video.md)
- [Browse and manage the device media library](device-media-library.md)
- [Pick and capture images](pick-and-capture-images.md)
- [Build a chat conversation](chat-conversation.md)
- [Show a live camera preview](camera-preview.md)
- [Record and reopen a camera movie](camera-movie.md)
- [Use platform-specific implementations from shared code](platform-leaves.md)
- [Open a screen from an incoming link](incoming-links.md)
- [Sign in with a passkey or hosted auth ceremony](passkey-sign-in.md)
- [Sign in with Apple or Google provider SDKs](provider-sign-in.md)
- [Receive push notifications](push-notifications.md)
- [Register routes from runtime data](programmatic-routes.md)
- [Show loading and recovery during navigation](navigation-feedback.md)
- [Protect unsaved edits during navigation](navigation-blocking.md)
- [Give a routed modal its own history](route-modals.md)
- [Retain native route controls](native-navigation-retention.md)
- [Keep route contracts current while developing](route-generation.md)
- [Keep page focus and document scroll coherent](navigation-focus.md)
- [Return after sign-in and replace account-owned screens](authentication-routing.md)
- [Bake route data into the bundle](baked-routes.md)
- [Build a responsive navigation shell](navigation-shell.md)
- [Build a responsive resizable workspace](resizable-workspace.md)
- [Ship video playback on web and native](video-playback.md)
- [Play a Lottie animation on web and native](lottie-animation.md)
- [Render a long vertical collection](virtual-list.md)
- [Manage an interactive data grid](interactive-data-grid.md)
- [Add shared action menus and breadcrumb overflow](shared-menus.md)
- [Build a settings list with reusable rows](settings-list.md)
- [Open System Settings on AppKit](appkit-settings.md)
- [Render a bounded content list](content-list.md)
- [Compose a shared screen layout](shared-layout.md)
- [Handle keys and copy text](keyboard-clipboard.md)
- [Add configurable workspace shortcuts](keyboard-shortcuts.md)
- [Add a system-wide hotkey for a background action](global-shortcuts.md)
- [Install a native application menu bar on desktop](app-menu.md)
- [Add a persistent tray icon on desktop](tray.md)
- [Enter and submit text reliably](text-entry.md)
- [Validate and save a shared form](validated-forms.md)
- [Search and enter selected values](search-and-token-entry.md)
- [Build a structured search field](power-search.md)
- [Compose action controls and interactive cards](interactive-actions.md)
- [Size a WebView to its document](webview-content-sizing.md)
- [Receive messages from a GTK WebView](gtk-webview-messaging.md)
- [Package an experimental AppKit app](macos-appkit-package.md)
- [Package a Linux GTK4/GJS app](linux-gtk-package.md)
- [Build and check an accessible screen](accessible-screen.md)
- [Announce a status without moving focus](accessibility-announcements.md)
- [Ship native code in a macOS leaf](macos-native-code.md)
- [Put an iOS material behind interactive content](liquid-glass.md)
- [Add a platform-native single-selection picker](native-picker.md)
- [Publish a typed component library](typed-component-library.md)
- [Display formatted content and status](display-content.md)
- [Render streamed Markdown](stream-markdown.md)
- [Shape a panel without changing child overflow](smooth-corners.md)
- [Add portable date and file inputs](date-picker.md)
- [Switch views with AppKit segments](appkit-segmented-control.md)
- [Adapt a native macOS screen to its window](appkit-responsive-layout.md)
- [Add a platform-native context menu to an octane subtree](context-menu.md)
- [Grow a multiline input](textarea-growth.md)
- [Edit a PIN without shifting cells](pin-entry.md)
- [Own shared temporary surfaces](shared-overlays.md)
- [Present an octane subtree in a platform-native bottom sheet](sheet.md)
- [Define and qualify a background refresh](background-refresh.md)
- [Sell and restore an in-app purchase](in-app-purchases.md)
- [Keep a session token private](secure-storage.md)
- [Persist structured data in a local database](local-database.md)
- [Localize an app with Lingui](localization.md)
- [Apply platform-specific CSS](platform-styling.md)
- [Use Bamboo CSS utilities across web and native](bamboo-css.md)
- [Ship a custom font across web and native](custom-fonts.md)
- [Add rich text editing](rich-text-editing.md)
- [Render SVG images on AppKit](appkit-svg-images.md)
- [Load and replace images on AppKit](appkit-image-loading.md)
- [Render bundled icons across web, mobile, and AppKit](bundled-icons.md)
- [Reorder and move draggable items](drag-and-drop.md)
- [Record a voice memo to WAV](voice-memo.md)

- [Restore and retire a hosted native session](hosted-auth-sessions.md)

- [Consume an incremental HTTP response](incremental-http.md)

- [Add a side drawer](drawer.md)

## Authoring contract

Use one Markdown file per outcome, with these fields and sections:

- `ID: kebab-case-name` — stable across title and filename changes.
- `Targets: web, ios, android, macos, linux` — only the applicable targets.
- `Related APIs: ...` — literal public symbols, packages, or configuration names
  to make discovery possible from a code change.
- `## Starting point` — reader knowledge, app setup, and the scope boundary.
- `## Requirements` — what the reader must be able to accomplish.
- `## Acceptance criteria` — bullet lines starting `- AC1:`, `- AC2:`, etc.;
  observable outcomes, including relevant failure and lifecycle behavior.
- `## Documentation` — one bullet per criterion, starting with its same ID,
  linking to guide sections or maintained examples. When no reference exists,
  use `- AC1: Gap: ...` and record the finding in Silo.

Keep criterion IDs stable; do not renumber survivors or reuse retired IDs for
new meanings. State any narrower target scope in the criterion itself. Write criteria around outcomes, not a prescribed implementation.
A linked section is a candidate source of coverage, not proof of completeness.
Do not copy implementation instructions into recipes or duplicate platform
limits: link to the guide and to `docs/testing/known-limits.md` where relevant.
Keep guide examples tiny; use maintained starter/demo files for larger examples.

## Maintain alongside framework changes

When a change affects a public contract, setup path, supported target, or user
outcome, inspect affected
recipes. Update expectations, docs, and examples in the same change. Bug fixes
revisit the affected criteria; deprecations revise the supported workflow.
Do not weaken criteria just to conceal a bug or missing documentation. An
intentional contract change must explain the changed expectation in the review.

Read the linked instructions as someone starting from the stated prerequisites.
Coverage is complete only if that reader can meet every criterion without
consulting framework source or relying on maintainer knowledge. Covering every
API name is insufficient. Seed new recipes from actual developer workflows,
including undocumented ones, rather than just the existing page inventory.

Run `bun run check:recipes`. It checks structure, IDs,
criterion mappings, and local links/Markdown heading anchors. Regression tests run with `node --test scripts/check-recipes.test.mts`.
It does not judge prose completeness, execute examples, or require access to Silo.

At handoff, identify affected recipes, doc changes, checks, and remaining gaps.

- [Observe and choose the primary window's screen orientation](screen-orientation.md)
- [Deliver a phone update between binary releases](ota-updates.md)
- [Capture an app-owned view and release the image](view-shot.md)

- [Request tracking authorization from an app action](tracking-transparency.md)

## Audit state in Silo

Recipe files own requirements, documentation links, and evidence boundaries.
They do not record which runs passed, failed, or remain pending. A linked test
or fixture identifies maintained coverage; it makes no claim that it ran at the
current revision. Store execution status and reports in Silo/local storage,
following [operational evidence](../exploration.md#operational-evidence).

Write an assessment for an explicit coverage review or qualification of the
affected criteria. During implementation, the updated recipe, docs, and
maintained example are the deliverables. Run `silo context`, then inspect
`silo table show recipe_audit` before writing an assessment.
The existing `docs_audit` table remains the page-level audit; `recipe_audit`
records one criterion assessment per recipe, target, and reviewed revision.
Requirements live only in these Git files. Audit rows carry:

- `recipe_id`, `criterion_id`, and `target` (`web`, `ios`, `android`, or
  `macos`).
- `reviewed_commit` and `recipe_blob` — the exact code/docs revision and recipe
  Git blob assessed; obtain them with `git rev-parse HEAD` and
  `git rev-parse HEAD:.agents/docs/recipes/<file>.md` after committing.
- `coverage`: `complete`, `partial`, or `missing`.
- `verification`: `not-run`, `typechecked`, or `runtime-tested`.
- `evidence` and `gap` — concise references/results and what remains; no copied
  requirements. A complete assessment has an empty gap.

Documentation review and execution are independent: a runtime demo can pass
while instructions remain incomplete. Mark verification only for checks that
exercise that criterion on that target. A docs build is not runtime evidence.
When qualifying a new revision, reassess the affected criteria. Retain the
reviewed revision on older evidence. Use Silo's optimistic revision when
correcting an existing row. Report missing applicable targets as gaps in a roll-up.
The Silo `recipe_audit.target` constraint accepts `web`, `ios`, `android`, and
`macos`. Use `gtk_recipe_checks` for GTK assessments and `windows_recipe_checks`
for native Windows assessments. These tables keep the same recipe/criterion/commit
identity and separate documentation coverage from execution evidence; their target
is implicit in the table name. Inspect the relevant table before writing, and
never relabel desktop evidence as a phone or AppKit target. If Silo is unavailable, report the
unrecorded findings at handoff and leave the audit pending rather than
claiming completion.
