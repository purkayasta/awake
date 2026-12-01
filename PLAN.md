# Code Awake — agreed implementation plan

## Product and behavior

- Publishable VS Code desktop extension for macOS, Windows, and mainstream systemd/logind Linux desktops.
- Standard CommonJS JavaScript with JSDoc; no JavaScript compilation or bundling, and no runtime npm dependencies.
- One shared status-bar toggle per OS user, VS Code edition, and profile. Start Off for a new session; new/reloaded windows mirror surviving windows. Reset Off after the last participating window closes.
- Keep the system awake while allowing screen locking and display sleep, subject to OS policy. No simulated input, persistent power changes, telemetry, network requests, or workspace access.
- Right status-bar item uses the matching power icon and only Off/On labels, with transition/error details in accessible text and tooltips. Commands: Toggle, Enable, Disable, Show Logs.
- Original amber-on-navy cup/power-symbol logo, editable SVG plus 256×256 PNG.

## Architecture

- VS Code minimum 1.95.0; activate after startup; local UI extension even with SSH, WSL or containers. Browser VS Code unsupported.
- macOS: built-in caffeinate -i tied to owner lifetime.
- Windows: small isolated C executable using PowerCreateRequest/PowerSetRequest. One private handle, no dynamic allocation, threads, general parser, dependencies or shell commands. Acknowledge success, block on stdin, release on EOF. Check API errors; one cleanup path; strict compiler/security options. Release CI builds x64/ARM64; users need no runtime/compiler.
- Linux: systemd-inhibit --what=sleep --mode=block around a pipe-bound waiter. Do not inhibit general idle handling. Missing utilities or permissions produce actionable errors without elevation.
- Event-driven local Unix socket/Windows named pipe coordination. One participating window owns the coordinator/backend. User-restricted endpoint, bounded validated messages, serialized commands, bounded recovery retries and no steady polling. Survivors elect a replacement and restore the requested state after owner exit.
- Cleanup on disable, failed startup, shutdown, pipe closure and owner death. Detect helper exits and startup/shutdown timeouts; never leave On after known backend failure.

## Quality and verification

- Optional checkJs/noEmit development checks and Node's built-in test runner.
- Tests for transitions, concurrent commands, cancellation, helper startup/exit/cleanup, shared startup, owner transfer/crash, stale endpoints, profile isolation and final shutdown.
- Windows helper integration checks: acquire request, stdin EOF, startup errors and forced termination; verify request disappears.
- Cross-platform CI checks JavaScript, runs tests, compiles helpers and packages VSIX. Extension-host smoke coverage for commands/status/default Off.
- Before release, manually verify locked-screen prevention, display sleep, disable and crash cleanup on all three platforms, GNOME/KDE and Windows traditional sleep/Modern Standby.
- Measure activation, idle CPU, helper memory, binary and VSIX sizes. No steady polling, no backend while Off, one backend while On.

## Release and identity

- Display name Code Awake; package awake; Marketplace publisher ID `pritompurkayasta` (from the configured Trusted Publishing entry). Confirm publisher ownership and extension availability before release.
- Deliver VSIX, README, screenshots, MIT license, changelog, troubleshooting and publishing instructions. Only runtime files/assets/docs in VSIX.
- Work on development; automatically publish after successful main push CI with Marketplace Trusted Publishing/OIDC, using the exact CI artifact. No long-lived publishing token. Configure trust for the exact repository/workflow and verify listing after release. This supersedes the earlier manual-release choice.
- After Marketplace publication succeeds, automatically create a GitHub Release at that CI revision with the same universal VSIX available for download.
- Store this plan before implementation. Fresh-context handoff: read PLAN.md, inspect current files and validation status, then continue implementation.

## Accepted limits and exclusions

- OS policy, forced sleep, lid closure and critical battery can override inhibitors. Modern Standby on Windows battery power has request-duration limits. Linux sleep inhibition may block ordinary explicit suspend. Owner-crash recovery can briefly interrupt inhibition.
- Exclude browser support, non-systemd Linux fallbacks, schedules, automatic enable settings, persistent services and JavaScript build steps.
- Source references: https://code.visualstudio.com/api/advanced-topics/extension-host ; https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-powersetrequest ; https://systemd.io/INHIBITOR_LOCKS/ ; https://code.visualstudio.com/api/working-with-extensions/publishing-extension

## Implementation follow-up agreed by the user

- No separately installed Node.js is required by extension users; VS Code supplies the extension runtime. Node/npm are development-only requirements.
- Run normal implementation checks now. Defer Security Audit, Ponytail Audit, and the installed Cloudflare audit skill until the user explicitly confirms the post-implementation audit phase. Document audit status honestly in README.
- Full Windows helper builds, real socket integration, extension-host GUI execution and locked-screen hardware validation may need CI/appropriate machines when blocked locally. A preview without Windows binaries must never be represented as a complete release.

## Icon revision

The user rejected the coffee-cup Marketplace logo and selected a simple power symbol with a subtle awake cue. Replace the cup with a pale power ring, amber stem and small sunrise rays on navy. Use standard Markdown image syntax in README; no HTML tags. The user subsequently requested the matching status-bar power icon as well; use a small single-glyph font, with theme-native colors.

## Release preparation — 2026-11-30

0.1.0 remains unpublished. Local checks and the installed-package macOS host suite pass. Successful baseline hosted CI covers Windows/macOS/Linux checks, Linux host execution, both Windows helper builds and x64 request cleanup. The local helpers match that CI artifact; the current candidate still needs its own CI. Locked-screen/hardware validation, runtime measurements, remaining security work and Marketplace identity/trust remain open. See docs/VERIFICATION.md for evidence and docs/PUBLISHING.md for the release checklist. No release gate is waived by preparing the local VSIX.

## Requested follow-up: closed-lid operation

The user requested closed-lid support during release preparation. General cross-platform lid-sleep prevention is not implemented: macOS idle assertions and Windows system-required requests do not override lid sleep; Linux requires separate handling and desktop validation. Keep this request open rather than claim support. Supported macOS external-display operation is documented in docs/DEVELOPMENT.md. Elevation, permanent policy changes and disabling locking remain excluded unless the user explicitly revises those requirements.
