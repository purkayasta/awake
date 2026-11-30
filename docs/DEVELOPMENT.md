# Develop and package Awake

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

The preview emits explicit warnings and is **not a complete Windows release**. `npm run package` requires both valid Windows binaries and verified repository metadata. See [publishing instructions](PUBLISHING.md) before release.


See [verification and release gates](VERIFICATION.md) for test results and pending platform checks.

The scoped `@vscode/vsce` override pins `minimatch` 11.0.1 to address [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249). Remove it when VSCE accepts a patched version upstream. Validate dependency changes with `npm audit`, `npm run check`, `npm test` and VSIX packaging.
