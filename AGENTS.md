# Awake contributor instructions

## Project

- Read `PLAN.md` for agreed behavior and `docs/VERIFICATION.md` for evidence and remaining release gates.
- VS Code desktop extension: CommonJS JavaScript with JSDoc, no JavaScript build step or runtime npm dependencies. Windows uses a small C helper.
- Keep changes small and reuse existing code. Do not add settings, schedules, background services or dependencies without a concrete requirement.

## Behavior to preserve

- One shared, default-Off toggle per local OS user, VS Code edition and profile. The status-bar item belongs on the right and displays only On or Off.
- Allow display sleep and locking. Never simulate input, change permanent power settings, request elevation, access workspace contents or add telemetry/network requests to the extension.
- Preserve bounded IPC validation, serialized commands, helper cleanup and recovery. Known backend failures must not leave the status On.

## Checks

- Run `npm run check` and `npm test` after code changes. Add a focused regression test for non-trivial behavior changes.
- `npm run test:host` needs desktop VS Code. CI runs it on Linux with an isolated VS Code installation and Xvfb.
- CI builds Windows x64/ARM64 helpers and packages the universal VSIX. A local preview missing helpers is not a Windows release.
- Record checks honestly: skipped tests, configured CI and manual hardware checks are distinct from passing results. Do not claim resource measurements without evidence.
- The source Security and Ponytail reviews were previously authorized and are recorded in `docs/AUDIT.md`. Full isolated security validation remains incomplete; the Cloudflare skill was unavailable. Release preparation does not imply completion of these gates.

## Git and publishing

- Use `12936435+purkayasta@users.noreply.github.com` for both author and committer email with per-command Git overrides; preserve global settings.
- Do not use force options or force pushes.
- Work on `development`; `main` is the release branch. CI runs automatically on pushes and pull requests.
- The user authorized automatic Marketplace publishing after successful push CI on `main`. `publish.yml` must use that run's artifact and exact source revision; never publish from development, pull requests, failed CI or another repository.
- Follow `docs/PUBLISHING.md`; verify identity, trusted publishing and platform release gates before merging release changes to `main`.
- Keep the Marketplace README concise; developer and verification details belong in `docs/`.
