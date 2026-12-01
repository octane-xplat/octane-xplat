# Windows test-host runbook

Internal framework-contributor instructions for testing the repository's
private Windows harness. This is not a downstream app setup guide. Windows is
experimental and UI support remains incomplete; see the
[Windows target notes](../design/windows-notes.md) for current evidence.

## Prepare Windows

Use a licensed Windows 11 x64 machine or VM. Allocate enough memory and disk
space for the workspace, dependencies, and a native build.

Install these Windows tools:

- Node.js 24.x x64 from the [official downloads](https://nodejs.org/en/download).
- The .NET 10 x64 SDK from Microsoft's [.NET 10 downloads](https://dotnet.microsoft.com/en-us/download/dotnet/10.0).
- The x64 Microsoft Visual C++ Redistributable. Use Microsoft's
  [latest supported downloads](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist?view=msvc-170).
- Enable Windows Developer Mode in Settings. NativeScript uses it for its
  development install flow.

Make **Bun 1.4.4** available using the
[Bun installation instructions](https://bun.com/docs/installation). On a shared
host, a task-local executable and process-local `PATH` can select this version
without replacing another task's runtime.

Check that Node, Bun, and .NET are available in the same PowerShell session.
`bun --version` must print `1.4.4`:

```powershell
node --version
bun --version
dotnet --version
```

## Get the workspace onto the VM

Reuse the host's existing repository checkout. On Windy, the preferred location
is `%USERPROFILE%\dev\octane-xplat`. Clone or copy the repository only when no
suitable checkout exists; do not create a clone for each verification run.
Inspect local changes and reserve the host before changing commits or running
tools against a shared checkout. Preserve another task's work.

Use the [shared-host scratch convention](host-artifacts.md) for agent uploads,
packages and logs. On Windy, keep them together under
`%USERPROFILE%\agent-scratch\octane-xplat\<task>\`; preserve authoritative source
and retained evidence outside that disposable tree.

From the repository root, the intended checks are:

```powershell
bun install --frozen-lockfile
bun run --cwd tools/windows-host xplat doctor
$env:NODE_OPTIONS = '--max-old-space-size=4096'
bun run turbo run build:windows typecheck --filter=@octane-xplat/mobile --concurrency=1 --continue=dependencies-successful
```

Turbo generates the app and typechecks the isolated Windows toolchain before
the shared app's Windows build. The 4 GB Node heap and sequential tasks let the
Windows typecheck complete on the 8 GB test host; the default heap exhausted
memory. The native build is uncached and passes the Windows program-directory
variables needed by NativeScript startup checks.

The workspace pins the matching NativeScript Windows packages. Do not upgrade
`@nativescript/windows`, core, or Vite independently while testing this
experimental target.

## Run an owned desktop helper

When an agent uses Task Scheduler to enter the signed-in desktop session,
set its own helper task to priority **4** before starting it. Task Scheduler's
default **7** gives the process below-normal CPU priority and low I/O and memory
priority; **4** uses the normal interactive profile. See Microsoft's
[priority mapping](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskschedulerschema-priority-settingstype-element).

After the helper registers its unique `$taskName`, configure that task:

```powershell
$ownedTask = Get-ScheduledTask -TaskName $taskName
$ownedTask.Settings.Priority = 4
Set-ScheduledTask -TaskName $taskName -Settings $ownedTask.Settings | Out-Null
Start-ScheduledTask -TaskName $taskName
```

Keep the host's resource reservation for the entire phase. Configure only the
helper's registered task. Allow enough time for installation and compilation,
and verify that owned child processes have stopped before a retry.

Record the native child's exit code separately from the scheduled helper.
PowerShell can report a null `ExitCode` after `Start-Process -PassThru` and
`WaitForExit`; a helper exiting zero does not prove that child succeeded.
Retain the process handle before waiting, as the maintained UIA clients do,
and reject a missing status:

```powershell
$child = Start-Process -FilePath $executable -ArgumentList $arguments -PassThru
$null = $child.Handle
$child.WaitForExit()
if ($null -eq $child.ExitCode) { throw 'Native child exit status is missing' }
if ($child.ExitCode -ne 0) { throw "Native child failed: $($child.ExitCode)" }
```

## Read live diagnostic files without locking their writers

Use explicit read/write sharing when inspecting a live console or stage file.
`ReadAllText` opens a reader that can briefly deny the next stage-file write,
causing the capture to fail even though the app is healthy. Keep observation
separate from the writer's progress:

```powershell
$stream = [IO.FileStream]::new($path, [IO.FileMode]::Open, [IO.FileAccess]::Read,
  ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
$reader = [IO.StreamReader]::new($stream, [Text.Encoding]::UTF8, $true)
try { $contents = $reader.ReadToEnd() }
finally { $reader.Dispose(); $stream.Dispose() }
```

The action-driver retry reproduced the restrictive-reader failure and verified
that this sharing mode permits the same stage write. Driver assertions and
the installed app were unchanged.

## Current status

The Windows-specific NativeScript doctor checks, generated WinUI build, and
registered-package launch have passed. Native component and OS-input checks
have found substantial parity gaps; the full demo harness is not a supported
Windows application yet. Direct launch from a noninteractive SSH session does
not establish desktop rendering; activate the registered app from a signed-in
Windows desktop session.
See [Windows target notes](../design/windows-notes.md) for the current
implementation blockers.

## October 23 preview upgrade

The workspace now pins core and Vite to `abae298` from
[NativeScript#11272](https://github.com/NativeScript/NativeScript/pull/11272).
The preview identifies itself as core `9.1.4-next.0` and Vite `8.0.21`;
registry core `9.1.4-next.0` lacks the Windows files, so preserve the URL pin.
The Windows runtime and CLI pins remain unchanged.

The rebase removes the upstreamed nested tab/frame fixes and Vite vendor
routing/path decoding. Local CSS layers, flex alignment, Windows pointer/input
and percentage-layout lifecycle repairs, re-export handling, and `.mobile`
resolution remain. The gesture rebase preserves upstream transparent-background
hit testing and contact-only pointer movement alongside local event ownership.

Package comparison and patch application are host evidence. Earlier Windows
runtime results do not qualify this preview: rerun build, launch, pointer,
keyboard, and percentage-layout checks on a Windows host before claiming it.

The documented SSH route refused the forwarded connection during the initial
upgrade. A subsequent physical-host attempt installed this preview successfully
and passed the standalone Windows typecheck, but the kitchen sink bundle failed
because `full-screen-page.mobile.ts` was reachable from shared native routing.
The page split cleared that boundary; the next build stopped on the mobile-only
command-palette accessibility helper. Neither attempt launched an app; see the
[physical-host lab record](windows-lab.md#page-preparation-split).

Host checks for this pin pass: installation with the frozen lockfile, patch and
compatibility synchronization, recipe structure, focused compatibility/upgrade
tests, touched-package and dependent typechecks (including Windows), and the
installed-package Windows pointer, input, and percentage-layout regressions. The pointer suite also covers preserved authored backgrounds and
contact-only touch movement from upstream. These exercise JavaScript with host
fixtures, not WinUI hit testing or OS input.

## Windows runtime beta pin

The Windows runtime pin is `@nativescript/windows@1.0.0-beta.28` while
core and Vite stay on `abae298` and the `nativescript` CLI dev pin is
unchanged, superseding the interim alpha.146 bump (a small maintenance delta
over alpha.144: nullable annotations, a `SupportedOSPlatform` attribute,
`in`-parameter and null-check fixes; identical file list and DotNetBridge
protocol). Beta.20 removes the static binding generator — the bridge creates
JS subclasses of .NET and WinRT classes at runtime — seals `app.nsbundle` with
a per-build key, moves devtools to port 43000, and drops
`privateNetworkClientServer` from its template manifest (the app's own
manifest is unaffected). Its storage projection fixes pair with later core
PR #11272 commits that are not in `abae298`; with `abae298` the service,
storage and secure-storage drivers passed on beta.20. Beta.18+
adds `JsTypedArray` marshaling that targets the Mason `byte[]` gap below.

Canvas `3.0.17` requires the paired Windows runtime and FontManager `1.0.22`.
Canvas `3.0.1` failed during Node-API lookup with `0xc0000409`. Canvas `3.0.17`
with runtime `beta.24` failed in `nativescript.dll` with `0x80000003`.
The Canvas patch recreates the WinUI panel when Core remounts the same Canvas
view and clears the cached size and scale so the replacement gets its first
layout. The [Windows Core fixture](https://github.com/octane-xplat/octane-xplat/pull/316)
verified 2D, WebGL, and WebGL2 readback, WebGPU submission, and a 2D redraw after
hot reload on x64 on that branch. See the upstream [Node-API lookup fix](https://github.com/NativeScript/canvas/pull/201)
and [FontManager registration fix](https://github.com/NativeScript/font-manager/pull/8).

The last qualified runtime was beta.20. Its packaged x64 build
(MSIX 1.0.0.229) passed the layout,
text-input, scroll and service drivers. The action, structure, tab,
selector, menu, table and layer drivers fail because xplat action controls
report a generic `NamedContainerAutomationPeer` (`ControlType.Group`)
instead of typed Button/TabItem/ComboBox/MenuItem peers — the
`xplatwindowsbutton` host never mounts, while stock WinUI controls keep
correct UIA peers. A same-source alpha.144 build of the parent commit
(MSIX 1.0.0.231) fails the same modes with the same zero
`WindowsActionControl` node count, so the loss is the source regression in
[#163](https://github.com/octane-xplat/octane-xplat/issues/163), not a
beta-line defect — alpha-line pins fail identically. Look up Silo
`scenario:windows-runtime-1.0.0-beta.20` for the artifacts and per-mode
results. The platform-resolution fix for #163 is in current source, but the
packaged action-peer drivers still need a rerun before claiming recovery.

Beta.24 has the same published template and managed bridge payload as beta.20;
the native runtime and build-tool binaries changed. Beta.20 results above do
not qualify beta.24. Keep the early MSIX content declarations: its template
still stages bridge files after Build or during Publish.

The bridge now passes WinRT objects to .NET as projected objects. The Mason
`byte[]` and Label `UIElement` workarounds below still need a targeted check
before they are kept or removed.

When switching runtimes for a qualification build, delete the generated
`tools/windows-host/platforms/` tree first. During the alpha.144 control build,
`ns build windows` left a platform tree with no `windows.csproj` and failed with
`MSB1009: Project file does not exist`. The rebuild after deleting that tree
logged `Copying template files...` and succeeded.


## Mason core package qualification

The Mason fork now maintains the Windows consumer under
`tools/mason-core/consumer/windows`, with preparation, native assertions and an
interactive MSIX runner. Use that fixture to qualify a relocated tarball; the
older lab-only 13-check smoke is insufficient. The source package includes the
CsWinRT projection repair and DotNetBridge content target, so a consumer must
not depend on app-local copies of those repairs.

The `0.1.0-alpha.144` bridge rejected both typed and
ordinary arrays for projected Mason `byte[]` arguments, reporting a
`System.String` to `System.Byte[]` cast. Core's package-owned managed adapter
accepts explicit JSON bytes and calls the unchanged native WinRT API. It also
retrieves `IMasonElement.Style`; the generated projection makes that property
explicit while exposing XAML's unrelated `FrameworkElement.Style` publicly.
These are observed native-consumer limitations, not upstream support.

A NativeScript Label's attached flex setters also call Widgets APIs whose
`UIElement` arguments fail that preview bridge. While Mason owns the child,
core mirrors those values into its own leaf and temporarily owns only the
native `alignSelf`, `flexGrow` and `flexShrink` setters. Detach restores the
original descriptors and Style prototype. Review these workarounds when the
Windows runtime pin changes; remove them only after equivalent native
geometry, buffer, ownership and input checks pass with the replacement.

The published Mason Core beta.15 tarball contains `index.windows.js`,
the Windows x64 DLL and WinMD, and the plugin targets. The Windows harness
still uses full MasonKit. Qualify the registry package with the maintained
consumer and rerun the framework's layout, scroll, and overflow fixtures
before switching the native preset and managed pin.
[Mason Core beta.15 release](https://github.com/octane-xplat/nativescript-mason/releases/tag/core-v1.0.0-beta.15)

The [extraction record](../design/mason-core-extraction.md#windows-core-host-status-2026-10-27)
covers the earlier relocated-package MSIX evidence.
