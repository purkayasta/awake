# Develop and package Code Awake

Development needs Node.js **22 or later** and npm; users of the installed extension do not.

```sh
npm ci --ignore-scripts
npm run check
npm test
```

The status icon is a bundled single-glyph font, colored by the VS Code theme. To regenerate it, run `python3 scripts/render-icon-font.py` with the development-only FontTools package installed; then regenerate the README artwork with `scripts/render-assets.py` and Pillow. Neither Python package is needed by extension users.

All extension source is standard JavaScript with JSDoc. `check` performs static analysis with `checkJs`/`noEmit`; it produces no JavaScript output. Press F5 in VS Code to launch the development extension, or run `npm run test:host` with desktop VS Code available.

Build each Windows helper from an MSVC developer shell for that architecture:

```powershell
npm run build:windows
```

The CI workflow builds both architectures using strict warnings and compiler/linker protections, runs platform tests, and produces the universal `artifacts/awake.vsix` review artifact. Both executables are bundled; the extension selects the current architecture at runtime. Building only the JavaScript never substitutes a fake or downloaded helper.

For a local macOS/Linux preview without Windows binaries:

```sh
npm run package:preview
code --install-extension artifacts/awake-preview.vsix
```

Generated VSIX packages live in the ignored `artifacts/` directory.

A preview with missing helpers emits explicit warnings and cannot support those Windows architectures. `npm run package` requires both valid Windows binaries and verified repository metadata. See [publishing instructions](PUBLISHING.md) before release.

See [verification and release gates](VERIFICATION.md) for test results and pending platform checks.

The scoped `@vscode/vsce` override pins `minimatch` 11.0.1 to address [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249). Remove it when VSCE accepts a patched version upstream. Validate dependency changes with `npm audit`, `npm run check`, `npm test` and VSIX packaging.

## Validate an installed candidate

On macOS, run the existing host suite against the installed extension in an isolated profile:

```sh
AWAKE_EXTENSION_PATH="$HOME/.vscode/extensions/pritompurkayasta.awake-0.1.0" npm run test:host
```

Adjust the directory for the installed version/edition. The suite enables and disables Code Awake only in its isolated session; on macOS it also terminates that session's helper to verify failure reporting and retry. It requires the completion marker, not just exit code zero. GUI execution and local IPC need OS permission; sandbox skips are not passing integration results.

For a universal candidate with both compiled helpers:

```sh
npm run package
```

Inspect the VSIX contents and test its extracted extension with the same `AWAKE_EXTENSION_PATH` mechanism. A local candidate is for review; Marketplace publication uses only the exact successful main CI artifact. See [publishing](PUBLISHING.md) for the release checklist.

## Closed-lid use

Closing a laptop lid and locking its screen are different power events. Code Awake currently inhibits idle system sleep; it does not override lid-triggered sleep.

| Platform | Current boundary |
| --- | --- |
| macOS | Apple's idle-sleep assertion permits lid-triggered sleep. For closed-display operation, use the Mac model's supported external-display setup; Code Awake alone cannot provide undocked closed-lid operation. |
| Windows | The helper's system-required request does not override user-initiated lid sleep. Any existing OS lid policy remains in control. |
| Linux | The sleep inhibitor alone does not guarantee lid handling. logind normally ignores high-level sleep inhibitors for lid events; desktop environments may handle the lid themselves. |

For a MacBook external-display setup, connect power, an external display and an external keyboard and mouse/trackpad. Approve accessories while unlocked if prompted, confirm the external desktop works, then close the lid and enable Code Awake from the external display. Follow the model's display requirements. Lock explicitly when stepping away; closing the lid is not proof the session locked. Test the actual setup before relying on unattended work. This is OS-provided closed-display operation, not a newly implemented Code Awake lid override.

Sources checked on 2026-11-30: [Apple sleep assertions and forced sleep](https://developer.apple.com/library/archive/qa/qa1340/_index.html), [Apple closed-display power/peripheral requirements for M3 models](https://support.apple.com/en-us/117373), [Apple accessory approval](https://support.apple.com/en-us/102282), [Windows power-request limits](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-powersetrequest), and [logind lid handling](https://www.freedesktop.org/software/systemd/man/latest/logind.conf.html).

General closed-lid support was requested during release preparation. It remains unresolved under the current no-elevation/no-permanent-power-changes constraints. A Linux low-level lid inhibitor would require separate desktop/permission/lock validation and would not solve the macOS or Windows limitation. No backend change or lid-support release claim was added.
