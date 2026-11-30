# Awake design

The agreed visual direction is a small utility that belongs in VS Code, with a distinct icon for the Marketplace.

- Mode: Operate. Primary task: toggle local system sleep prevention and see its actual state.
- Status bar: right-aligned, with the bundled monochrome awake-power glyph matching the logo. Only On and Off text labels; On appears once sleep prevention is active. Transition and error details stay in tooltips and logs. Theme-native foreground/background; no branded colors or animation inside the editor.
- Accessibility: native keyboard interaction and an explicit accessible button label describing state and action. Tooltips explain profile-wide sharing and display/lock behavior.
- Marketplace icon: 256×256, navy #142333, pale #e9f4ff power ring and amber #f8bf61 stem with three small sunrise rays. Source assets/icon.svg; rendered assets/icon.png.
- README status image: illustrative preview, labeled as such; never represented as a screenshot of an executed extension host.
- No extra panels, onboarding, notifications on successful toggles, webview or settings surface.

Presentation strings are covered by automated tests. Visual appearance, keyboard interaction and accessible announcements remain manual release checks; the README image remains an illustration.
