# Verification and release gates

## Publishing follow-up — 2026-11-30

Main [publish run 46523321732](https://github.com/purkayasta/awake/actions/runs/46523321732) failed during Marketplace OIDC exchange: vsce 4.0.0 omitted the required API version. The development fix pins vsce 4.1.0 and adds a mocked HTTP regression check for the versioned exchange. `npm run check` and all 28 Node tests passed locally outside the socket-restricted sandbox, with no skips. Dependency installation reported zero vulnerabilities.

A later publish attempt reported that display name `Awake` was taken. The next candidate uses `Code Awake`; Marketplace acceptance remains unverified. The workflows also update checkout and setup-node to Node 24 based v5 actions to address the runner warnings. Local `npm run check` and all 28 Node tests passed outside the socket-restricted sandbox, with no skips. `npm run package` produced a VSIX with both Windows helpers and a manifest displaying `Code Awake`; its prepublish test run skipped 3 IPC tests inside the sandbox. Hosted CI for this candidate has not run.

The workflow now creates a GitHub Release with the same CI VSIX only after Marketplace publishing succeeds. Mocked CLI tests cover revision selection, draft/upload/publication ordering, reruns and upload failure. Live OIDC authentication, GitHub Release creation and asset download remain unverified; no publication or release was performed locally. Earlier candidate/hardware evidence below retains its original scope.

## Current release candidate — 0.1.0, 2026-11-30

Prepared locally on `development`, based on `0b9ea0a9f348193a21e0f37108adbed32916fe87` with the source-review fixes and documentation updates. This candidate is not published and its current changes have not run in hosted CI. Local environment: macOS ARM64, Node.js 26.12.1, VS Code 1.148.0.

| Check | Latest evidence |
| --- | --- |
| `npm run check` | Passed |
| `npm test` outside the socket-restricted sandbox | 24 passed, 0 failed, 0 skipped |
| `npm run test:host` against installed `purkayasta.awake-0.1.0` | Passed in an isolated desktop profile; actual default Off, commands, macOS enable/disable assertions, helper failure clearing On, and explicit retry |
| Packaged VSIX host test | Passed against the extracted candidate in an isolated desktop profile; the final README-only repack has identical runtime/helper bytes |
| Host presentation | Text/tooltip functions checked; actual status-bar appearance and accessibility still need visual/manual checks |
| macOS native helper | Real idle-system-sleep assertion acquired and released; no locked-screen duration claim |
| `npm audit --omit=optional` | Refreshed: 0 vulnerabilities reported; not a source security clearance |
| `npm run package` | Passed; universal `artifacts/awake.vsix`, 15 archive entries, both Windows architectures, developer documents excluded |
| Final packaging prepublish tests | 24 passed, 0 failed, 0 skipped outside the sandbox |
| Local Windows helper provenance | Both files match the downloaded VSIX from successful baseline CI byte for byte; hashes below |
| Locked-screen and hardware matrix | Pending; no user-confirmed result recorded |
| Runtime CPU, memory and activation | Not measured |
| Marketplace publisher ownership/name and OIDC trust | Unverified; blocks release |

The installed-package host test used `AWAKE_EXTENSION_PATH` pointing to the installed extension directory. The runner requires a completion marker as well as a successful process exit. Earlier local host attempts did not complete; the successful installed-package run supersedes that local blocker. It does not replace hosted testing of the current candidate or a visual UI check.

An inspection of the user's active session showed a caffeinate idle-system-sleep assertion and no display-sleep assertion; that observation alone does not establish extension ownership. `pmset -g custom` reported AC system sleep `0` (disabled) and display sleep 10 minutes. Remaining awake while locked on this configuration cannot prove Awake prevented idle sleep. No power settings were changed.

Local artifact: `artifacts/awake.vsix`; its SHA-256 is recorded in `artifacts/awake.vsix.sha256`. The archive has 15 entries; its manifest and all runtime/helper bytes were compared with local source.

## Verified hosted baseline

[Check and package run 46514584683](https://github.com/purkayasta/awake/actions/runs/46514584683) succeeded for `0b9ea0a9f348193a21e0f37108adbed32916fe87` on `development`. Job and step results were inspected on 2026-11-30:

- JavaScript checks/tests passed on Ubuntu, macOS Intel and Windows.
- The Linux desktop extension-host smoke step passed.
- MSVC built x64 and ARM64 helpers. Windows x64 smoke checks verified request acquisition, removal after stdin EOF and removal after termination. ARM64 execution was skipped by design; its successful build is not a hardware test.
- Universal VSIX packaging passed.

Local helper SHA-256 values match that run's `awake-vsix` artifact:

| Architecture | SHA-256 |
| --- | --- |
| x64 | `e2519af7462b73976336bd9a7281ed00618130758b18cf64bdf2648e0fb65ec6` |
| ARM64 | `484dada52585b51a300df23d5209f3a1793b708edde9f34ef6f3ce17f61125cc` |

The native source is unchanged from that baseline. This establishes artifact correspondence, not signing or independent binary authentication. Current source fixes, tests and workflow changes still need their own successful CI run before release. Publication must use the exact successful main-push run's artifact, never this local package or the older baseline artifact.

## Closed-lid request

General closed-lid sleep prevention remains unimplemented and unverified; see [platform boundaries](DEVELOPMENT.md#closed-lid-use). Mac external-display operation depends on the OS and hardware setup. Add separate docked/undocked, AC/battery and lock checks before claiming support; the current idle-sleep tests do not establish lid behavior.

## Remaining release gates

- Run CI for the final reviewed source, then successful main-push CI for publication.
- Complete the manual matrix below, including Windows ARM64 execution, Windows ACL isolation, Modern Standby and Linux GNOME/KDE.
- Record runtime measurements and finish the outstanding security validation described in [AUDIT.md](AUDIT.md).
- Verify publisher ownership, extension identity and Marketplace Trusted Publishing. The GitHub `marketplace` environment was inspected: its sole deployment branch policy is `main`, with no required-reviewer rule. Marketplace-side trust remains unverified.

## Manual platform matrix — required before public release

Run on macOS, Windows x64 and ARM64, and systemd/logind Linux with both GNOME and KDE. Include Windows traditional sleep and Modern Standby, AC and battery. Record OS/desktop/VS Code versions, duration, power source and results without recording usernames, project paths or unrelated process details.

1. Start fresh: Off, no Awake-owned inhibitor/helper. Toggle On and confirm the OS request appears.
2. Wait beyond the configured idle-sleep timeout with the display allowed to turn off. Confirm ongoing local work and absence of idle suspend.
3. Lock manually, wait beyond the timeout again, unlock and verify that work continued. Record platform policy overrides as limitations.
4. Toggle Off: verify the request disappears and normal idle sleep is allowed again. Do not claim the system must sleep immediately; OS idle timers and other applications affect timing.
5. Repeat with two windows. Toggle either window, open another, close the coordinator window, reload a window, force-terminate its extension host and confirm surviving windows converge with only one backend.
6. Close the final window. Verify no lingering helper/request. Open a new window and confirm Off.
7. While On, terminate just the helper. Confirm Off with error details in the tooltip, useful logs and explicit retry. Exercise denied permission and missing utility/helper paths.
8. Compare separate profiles/editions and Remote SSH/WSL/Containers: only the intended local shared session should change.

OS inspection: `pmset -g assertions` on macOS, `powercfg /requests` on Windows (may need an elevated inspection terminal), and `systemd-inhibit --list` on Linux. Only inspect; the extension never changes power plans or invokes elevation.

## Resource measurements

Measure first activation, Off idle, On idle and recovery separately, with a warmed-up VS Code and other extensions controlled. Record helper RSS/private memory, cumulative CPU over at least five idle minutes, binary size and VSIX size. Include both Windows architectures and both power sources when practical. The machine remaining awake consumes power even when extension CPU is near zero.

Acceptance: no periodic input or application polling, no backend while Off, one backend per On session, bounded cleanup and no hidden service. Publish measured numbers only after recording the method and platform.

## Authorized audits — status

The source review and its fixes are recorded in [AUDIT.md](AUDIT.md). Full isolated Security validation remains incomplete. The Cloudflare audit skill was unavailable and has not run. The refreshed dependency advisory result is separate from source security validation. No new full audit was performed during release preparation.

## Earlier evidence

The initial implementation had 20 passing tests; source-review regressions brought this to 23 and the packaged-host runner regression to 24. Earlier sandbox runs skipped three socket tests, and early host runs exited without their completion marker. These were incomplete results, not passes. Latest results and revision scope are recorded above.
