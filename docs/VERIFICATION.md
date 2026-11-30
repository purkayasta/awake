# Verification and release gates

## Local implementation checks

Recorded 2026-11-30 on macOS ARM64, Node.js 26.12.1, VS Code CLI 1.148.0. Source is tracked in the public `purkayasta/awake` GitHub repository; see GitHub Actions for revision-specific hosted results. Do not interpret configured CI as an executed cross-platform result.

| Command/check | Local outcome |
| --- | --- |
| `npm run check` | Passed; strict JSDoc/checkJs with no output generation |
| `npm test` | 20 tests: 20 passed, 0 skipped, 0 failed (rerun with local socket access) |
| In-memory coordinator tests | Passed: shared state, rapid toggles, joining On session, orderly handover, rejected unauthenticated connection, concurrent stale-owner replacement |
| Real multi-process integration | All three tests passed after filesystem/network restrictions were removed; earlier sandbox runs skipped them |
| macOS native smoke test | Passed: own caffeinate PID held PreventUserIdleSystemSleep and disappeared after stop |
| Helper lifecycle tests | Passed: startup failure, unexpected exit, forced stop and five-second startup-timeout cleanup |
| Extension-host smoke test | Blocked: CLI exited without the suite completion marker, alongside an Electron codesign/task inspection error. The runner correctly rejects this as incomplete, rather than calling exit code zero a pass |
| Windows helper builds/tests | Not run; Windows/MSVC CI is supplied but has not executed |
| Locked-screen / Linux desktop / Windows hardware tests | Not run; manual release gate |
| Full release packaging guard | Correctly refuses packaging without real Windows binaries |
| Marketplace publisher/name availability | Unverified |
| npm dependency audit | Authorized and run: 5 findings before updates (2 high, 3 moderate); 0 after dependency updates and a scoped minimatch override |
| Full source audits | Not run; awaiting user confirmation |

The local preview VSIX excludes Windows helpers and is not a complete cross-platform release. The published package must contain both actual compiled PE architectures. The user authorized the npm dependency audit; it reports zero known vulnerabilities after the updates. No full security or whole-repository audit has been performed.

Source budget at implementation: four JavaScript runtime files, approximately 24 KB total; 67 lines of C; zero runtime npm dependencies. These are source/package-size facts, not measurements of runtime CPU or memory. The icon is original geometric artwork. No native binary size is claimed before compilation.

- JavaScript is checked with JSDoc/checkJs/noEmit; no transpilation or bundle.
- Node test runner covers helper lifecycle, bounded IPC frames, Windows CRLF readiness and in-memory shared-window coordination.
- Real socket tests skip only when the OS sandbox denies socket creation. CI must execute them; a skip in CI is a failure.
- Windows helper builds and Windows smoke checks require Windows/MSVC.
- Full Security, Ponytail and Cloudflare audits remain deferred. The focused npm dependency audit was separately authorized and completed.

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

## Requested audits — pending confirmation

Do not run these until the user explicitly authorizes the post-implementation audit phase:

- Security Audit skill: whole source, IPC, native memory/handle lifecycle, packaging and release workflow.
- Ponytail Audit skill: whole-source correctness, lifecycle races, test gaps, overhead and unnecessary code.
- Installed Cloudflare audit skill: discover the actual installed skill and follow its source instructions; do not assume its identity or claim it has executed.

After authorization, record scope/revision, findings and fixes, rerun affected checks, and update this document. Real-platform checks remain separate evidence.
