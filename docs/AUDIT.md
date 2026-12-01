# Source audit and code review — 2026-11-30

What this repo does: Code Awake shares one local sleep-prevention toggle across VS Code windows in a profile. This review assumes one OS user with several windows, occasional owner crashes, and release jobs in GitHub Actions.

Reviewed base: `0b9ea0a9f348193a21e0f37108adbed32916fe87`, followed by the local fixes described below on `development`. No commit, push, merge or publication was performed.

## Scope and security status

Reviewed all four runtime JavaScript files, native C helper, JavaScript tests and fixtures, PowerShell/build/package scripts, Python asset generators, manifests, lockfile, ignore rules, workflows and project documentation. Existing PNG/font assets were treated as packaged assets; the Windows executables were checked for PE architecture and inclusion, not rebuilt or independently authenticated.

Used the Security Audit, Ponytail, Ponytail Audit and Ponytail Review instructions, with separate read-only reviews of IPC, power/UI and release/native code, followed by an independent review of the fixes. No cross-user exploit or privilege escalation was established. The two reproduced coordinator defects below are lifecycle bugs; they are not assigned vulnerability severities.

**This is a source review, not a completed security clearance.** The full Security Audit workflow remains incomplete. Its mandatory OS-enforced execution isolation and formal staged evidence/verification workflow were not completed. Repository-required implementation checks ran normally; they are not sandboxed security reproduction evidence. No live attack, hosted-control probe, registry/advisory refresh or release operation was performed. No compatible prior security coverage ledger was available.

The referenced Cloudflare audit skill was not present in the installed skills or plugin cache searched for this run. It was not executed. No Cloudflare application or deployment configuration exists in this repository.

## Findings and changes

### 1. Pending handshakes escaped the socket limit and cleanup — fixed

- **What this is:** `src/coordinator.js` accepts local IPC connections before authenticating them.
- **Problem:** Only authenticated sockets counted toward the 128-connection limit and were destroyed on shutdown. A pending connection could authenticate during shutdown, cancel its authentication timeout, and hold server closure open.
- **Fix:** Track all accepted connections for admission and shutdown. Keep authenticated clients separate for state broadcasts.
- **If left unfixed:** Opening/closing windows at the wrong time could delay or block owner cleanup. Pending sockets could exceed the intended connection cap.

The new regression accepted 128 extra pending connections on the original code instead of the expected 127 alongside the owner's connection. It failed before the fix. It now verifies the bound and destruction of pending sockets on shutdown. The in-memory transport verifies socket cleanup; it does not independently reproduce a real OS server-close deadlock.

### 2. A response arriving during disposal retained a connection — fixed

- **What this is:** The first coordinator state response completes attachment.
- **Problem:** Disposal could run after the handshake was sent but before that response arrived. The response then assigned a socket and called the window's state callback after disposal had begun.
- **Fix:** Destroy responses received by a disposed coordinator before accepting state or completing attachment.
- **If left unfixed:** A closed window could retain an IPC connection and receive state changes.

The new deterministic delayed-response test failed on the original code because attachment succeeded after disposal. It now verifies rejection, no surviving socket and no state callback.

### 3. Host smoke test could pass after coordinator startup failed — strengthened

- **What this is:** `test/host-suite.js` runs inside desktop VS Code.
- **Problem:** Activation and commands catch coordinator errors. Assertions using fabricated presentation states could still report success after startup failed.
- **Fix:** Require the real session owner, attach an observer, and assert the actual initial Off state before accepting a pass. A Node regression rejects missing and non-Off sessions without writing the pass marker.
- **If left unfixed:** A release smoke test could miss a broken coordinator.

The observer uses the isolated runner's default-profile `User/globalStorage/<extension-id>` layout. At review time, real host execution was incomplete locally. The later installed-package host run passed and now exercises real macOS Enable/Disable/Toggle, helper assertions, failure clearing On and retry. Actual status-bar rendering remains a manual check.

### 4. Redundant release/package paths and shipped documents — removed

- **What this is:** CI retained a missing-repository fallback, while the VSIX included four development documents.
- **Problem:** Release packaging could follow a preview-style fallback after metadata was removed. Runtime never reads the four documents.
- **Fix:** Use the existing strict `--release` guard and one packaging command. Remove the now-unused `--require-binaries` alias and preview's redundant missing-repository flag. Link README documentation directly to the repository and exclude those documents from the VSIX. Reuse the shared helper-stop/reset operation in `PowerController`.
- **If left unfixed:** Packaging retains unnecessary branches and installs 16,558 uncompressed bytes of developer documents.

Zero runtime dependencies were added or removed; there were already none. The fixes require additional connection tracking and regression tests, so the overall source diff is not a net line-count reduction.

## Controls retained

- User-owned private Unix session directory/socket, bounded owner metadata, random handshake capability, frame limits, validated command shapes, per-connection outstanding-command limits and bounded outbound buffering.
- Serialized backend commands, owner election, stale-owner recovery, helper timeouts and failure reporting.
- Fixed helper invocations; no workspace input, telemetry, runtime network client, elevation or persistent power-policy changes.
- Native helper with fixed storage, checked power API calls, one cleanup path and a non-inheritable request handle. It is necessary for Windows support.
- Read-only ordinary CI permissions, commit-pinned Actions, install lifecycle scripts disabled, publication restricted to successful same-repository main push CI, exact source SHA and exact producing run's artifact.

Node documents that [`server.close()` waits for existing connections](https://nodejs.org/api/net.html#serverclosecallback). Windows [pipe access depends on its security descriptor](https://learn.microsoft.com/en-us/windows/win32/ipc/named-pipe-security-and-access-rights); source inspection alone does not prove installed Windows ACL isolation. GitHub documents the [privileges and risks of `workflow_run`](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run); source event filters do not establish Marketplace trust or branch protection.

## Performance and remaining limits

The source uses events rather than steady polling and one backend per active shared session. The review found no justified replacement for the native helper or coordination layer. Socket admission now bounds pending handshakes as well as authenticated clients. No CPU, memory, activation-time or battery-life improvement is claimed; those require measurement.

A crash between creating the owner directory and writing its metadata can still require manual session-directory cleanup, as the existing recovery error explains. Automatically removing an ownerless directory without a safe election protocol could delete another window's in-progress claim; that change was not added speculatively.

Release-preparation follow-up verified successful baseline Linux host CI, both Windows builds and x64 helper execution. Local helper bytes match that baseline CI artifact. The installed-package macOS host suite passed and the refreshed `npm audit --omit=optional` reported zero vulnerabilities. The current revision still needs hosted CI; Windows ARM64 execution, cross-user Windows ACL checks, Linux GNOME/KDE and locked-screen hardware checks, resource measurements, publisher identity, Marketplace OIDC trust and remaining isolated security validation are open. GitHub marketplace environment inspection confirmed a main-only deployment policy with no required reviewers. See [VERIFICATION.md](VERIFICATION.md) for scope; these checks do not complete the full security workflow.

Verdict: the identified source defects are fixed and covered by local regressions. Platform and security validation gates remain open; see [VERIFICATION.md](VERIFICATION.md) for command results.
