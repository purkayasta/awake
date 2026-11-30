![Awake icon](assets/icon.png)

# Awake

Keep your computer awake. Let the screen lock. Let your work continue.

One toggle in the **bottom-right status bar**:

- **Awake: Off** — click to prevent system sleep.
- **Awake: On** — click to allow normal sleep again.

![Awake On and Off states](assets/status-bar.png)

*Illustrative preview; colors follow your VS Code theme.*

Awake starts **Off**. Windows in the same VS Code profile share the toggle. Turn it off or close the last participating window to release the sleep-prevention request.

## Requirements

VS Code **1.95+** on desktop. No separate Node.js installation is needed.

| Platform | Requirements |
| --- | --- |
| macOS | Uses built-in `caffeinate` |
| Windows x64 / ARM64 | Uses a bundled native helper |
| Linux | Requires `systemd-inhibit`, logind and permission to inhibit sleep |

With SSH, WSL, Dev Containers or desktop Codespaces, Awake keeps your **local computer** awake. Browser VS Code is unsupported.

## Privacy and limits

No simulated input, telemetry, network requests or permanent power-setting changes. No sleep-prevention helper runs while Off. Your display can still turn off and lock.

Lid closure, forced sleep, critical battery and organization policies can override Awake. Windows Modern Standby on battery can limit requests; Linux sleep inhibitors may also block ordinary manual suspend. **On** indicates an active backend, not a guarantee against every sleep transition.

## Need help?

Run **Awake: Show Logs** from the Command Palette. Transition and error details appear in the toggle's tooltip. The palette also offers **Awake: Toggle**, **Enable** and **Disable**.

Platform verification is still in progress. See [verification status and known limits](docs/VERIFICATION.md), [development](docs/DEVELOPMENT.md) and [publishing](docs/PUBLISHING.md) for details.

[MIT License](LICENSE)
