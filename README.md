# OmniChat

A fast, local-first **Electron + React + TypeScript** desktop app for managing unlimited **WhatsApp, Telegram, Discord, Slack, Messenger, Matrix/Element, Microsoft Teams, Google Chat, X Messages**, and **custom web chat** accounts side by side — each in its own persistent, isolated session.

## What's New in v2.0

- **New OmniChat Identity & Icons**: Redesigned squircle logo across the app UI, macOS `.icns`, Windows `.ico`, and menu bar / system tray icons.
- **Keep-Alive Sessions**: Switching tabs no longer reloads messengers. WebSockets, scroll position, and background notifications stay live.
- **Working Native Notifications & Unread Badges**: Isolated `webview-preload` bridge captures web notifications securely with `contextIsolation: true`; clicking a notification focuses the exact chat tab. Includes Dock/taskbar unread badges and live tray tooltips.
- **Web Audio Sound Engine**: 4 distinct synthesized notification sounds (`Chime`, `Bell`, `Pop`, `Ping`) with volume control and preview — zero external audio dependencies.
- **Cross-Platform Desktop Polish (macOS & Windows)**:
  - Native macOS `hiddenInset` traffic-light chrome & Template menu bar icon
  - Native Windows `titleBarOverlay` chrome & `AppUserModelId` for Windows notifications
  - Single-instance lock, system tray / menu bar support, off-screen window bounds recovery
  - OAuth/SSO popup allowlist + safe external link handling
  - Media & camera permission handler for voice/video calls
- **Modern UI & Themes**: Full **Dark**, **Light**, and **Auto (OS)** themes, collapsible icon-rail sidebar, tab accent colors, mute per tab, zoom controls, inline navigation toolbar, drag-and-drop reordering, and custom URL support.
- **100% Local-First**: Zero cloud sync or telemetry; export/import your layout as JSON anytime.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd/Ctrl + N` | Add new chat account |
| `Cmd/Ctrl + K` | Quick switcher |
| `Cmd/Ctrl + 1–9` | Jump directly to tab 1–9 |
| `Cmd/Ctrl + B` | Toggle compact icon-rail sidebar |
| `Cmd/Ctrl + R` | Reload active chat |
| `Cmd/Ctrl + = / - / 0` | Zoom in / out / reset active chat |
| `Cmd/Ctrl + ,` | Open Settings |

## Development

```bash
npm install
npm run dev
```

### Typecheck & Build

```bash
npm run typecheck
npm run build
```

### Packaging for Release

```bash
# macOS (Apple Silicon arm64 + Intel x64 DMG & ZIP)
npm run dist:mac

# Windows (x64 NSIS installer & ZIP)
npm run dist:win

# Both
npm run dist:all
```

Release artifacts, `SHA256SUMS.txt`, `release-manifest.json`, and the standalone `download.html` release page are placed in `release/`. Upload the contents of `release/` directly to your website or attach them to a GitHub Release via the included [release workflow](.github/workflows/release.yml).

## Project Structure

```text
OmniChat/
├── .github/workflows/release.yml   # Automated macOS + Windows CI release builds
├── assets/                         # Runtime icons (tray icons + app icon PNG)
├── build/                          # Master SVG logo, icon.icns, icon.ico, icon.png
├── src/
│   ├── main/                       # Electron main process, preload, webview-preload
│   ├── renderer/                   # React UI, components, Web Audio sound engine, themes
│   └── shared/                     # Shared types, platform configs, utilities
└── release/                        # Packaged installers, checksums, website download page
```

## License

MIT
