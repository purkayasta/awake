# Awake

<!-- impeccable:product-schema 1 -->

## Platform

VS Code desktop extension; native VS Code status-bar controls on macOS, Windows and Linux.

## Stack

User-approved standard JavaScript with JSDoc, no JavaScript build; small bundled C helper for Windows.

## Users and purpose

Developers keeping local work running while away, including while their computer is locked. The user prioritizes minimal CPU and memory overhead.

## Capabilities and constraints

One shared, default-Off toggle across windows in one VS Code profile. Display sleep and locking are allowed. No input simulation, telemetry, persistent power-policy changes or separate Node.js installation for users. See PLAN.md for approved behavior and accepted OS limits.

## Brand commitments

Provisional name Awake; minimal power-symbol logo with a subtle sunrise cue on navy, selected by the user to replace the coffee-cup logo; matching monochrome power status icon and explicit text states. Marketplace availability remains unverified.

## Evidence

No measured performance or real-platform verification claims may be invented. The user authorized audits on 2026-11-30; see docs/AUDIT.md and docs/VERIFICATION.md for completed source work and remaining gates.

## Release status

0.1.0 is an unpublished release candidate. Local checks and installed-package macOS host tests pass; baseline cross-platform CI passed. Final-revision CI, manual hardware checks, resource measurements, remaining security validation and Marketplace identity/trust remain release gates. See docs/PUBLISHING.md for the checklist.

Closed-lid operation was requested but is not a supported override in 0.1.0. The OS controls lid sleep; see docs/DEVELOPMENT.md for the macOS external-display setup and platform boundaries.
