# Awake

### Step away. Keep your work going.

One click keeps your computer awake while VS Code is open. Your display can sleep. You can lock your screen. Your local work can carry on.

![Awake Off and On in the VS Code status bar](assets/status-bar.png)

*Illustration; the real toggle follows your VS Code theme.*

## Click. Lock. Walk away.

Find **Awake** at the bottom right of VS Code.

| You see | Click to… |
| --- | --- |
| **Awake: Off** | Keep the computer awake |
| **Awake: On** | Allow normal sleep again |

Prefer the keyboard? Open the Command Palette and run **Awake: Enable** or **Awake: Disable**.

Every new session starts **Off**. Windows in the same local VS Code edition and profile share one toggle. Close the last participating window and Awake releases its sleep request.

## Small by design

No settings to tune. No separate Node.js to install. No resident background service or polling loop.

Awake uses your operating system’s sleep-prevention API. It never fakes keystrokes or mouse movement, reads your workspace, sends telemetry or network requests, or changes permanent power settings.

| Desktop | What it uses |
| --- | --- |
| macOS | Built-in `caffeinate` |
| Windows x64 / ARM64 | A bundled native helper |
| Linux | `systemd-inhibit` and logind, with permission to inhibit sleep |

Requires **VS Code 1.95+ on desktop**. With SSH, WSL, Dev Containers or desktop Codespaces, Awake acts on your **local computer**. Browser VS Code is unsupported.

## Before you step away

**On means an active sleep-prevention backend.** Lid closure, forced sleep, critical battery and organization policies can still override it. Windows Modern Standby on battery can limit requests. On Linux, the sleep inhibitor may also block ordinary manual suspend. Keeping a computer awake uses power. **Awake does not override sleep when you close the lid.** For a MacBook, use Apple’s supported external-display setup; see [closed-lid use](https://github.com/purkayasta/awake/blob/development/docs/DEVELOPMENT.md#closed-lid-use).

If something goes wrong, hover over the toggle for details or run **Awake: Show Logs**.

Version 0.1.0 is a release candidate. Hardware verification is still in progress; see the remaining release gates before relying on unattended operation. See [verification and release gates](https://github.com/purkayasta/awake/blob/development/docs/VERIFICATION.md).

---

[Report an issue](https://github.com/purkayasta/awake/issues) · [Development](https://github.com/purkayasta/awake/blob/development/docs/DEVELOPMENT.md) · [MIT License](LICENSE)
