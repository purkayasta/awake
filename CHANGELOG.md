# Changelog

## 0.1.0 — unreleased

- Use the Code Awake display name throughout the extension and update CI actions for Node 24.
- Update vsce for the current Marketplace OIDC contract and attach the published VSIX to an automatic GitHub Release.
- Shared, default-Off status-bar toggle across VS Code windows in one profile.
- System sleep inhibition on macOS, Windows, and systemd/logind Linux desktops.
- Native Windows helper; no JavaScript build step or runtime npm dependencies.
- Local execution with SSH, WSL, and Dev Containers.
- Bound pending IPC connections and close them during owner shutdown; reject responses after window disposal.
- Strengthen host smoke checks, simplify release guards and keep developer documents out of the installed package.
- Validate real macOS host enable/disable, helper-loss reporting and retry against an installed package in an isolated profile.
- Document verified baseline CI/helper provenance and outstanding release gates.
