# TankWeb

**A lightweight, privacy-focused browser built with Electron**

TankWeb is a custom browser shell that puts you in control of your sessions, tabs, and data. Built on Electron’s modern `BaseWindow` + `WebContentsView` architecture, it gives you a clean foundation for privacy tools and power-user features.

![Electron](https://img.shields.io/badge/Electron-45%2B-blue)
![Node](https://img.shields.io/badge/Node.js-LTS-green)
![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)
![Version](https://img.shields.io/badge/version-0.2.0--alpha-orange)

## Features

### Browsing
- Multi-tab support with drag-and-drop reordering
- Frameless window with a clean custom titlebar
- Back / Forward / Reload + smart address bar
- Favicons and loading indicators on tabs
- Keyboard shortcuts for common actions

### Adaptive Interface
- Tab bar and toolbar automatically match the current page’s colors
- Works on both light and dark websites
- Can be toggled on or off
- Smooth transitions when switching tabs

### Privacy Tools
- **Copy Clean URL** — strips tracking parameters while keeping useful ones
- HTTPS indicator in the address bar
- Optional sidebar for quick tab filtering

### UI
- Fully custom icon set
- Progress bar on page load
- Toast notifications
- Dark theme with refined spacing and transitions

## Quick Start

```bash
git clone https://github.com/totallytxnk/TankWeb.git
cd TankWeb
npm install
npm start
```

## Shortcuts

| Action              | Shortcut              |
|---------------------|-----------------------|
| New tab             | `Ctrl+T`              |
| Close tab           | `Ctrl+W`              |
| Next / Previous tab | `Ctrl+Tab` / `Ctrl+Shift+Tab` |
| Focus address bar   | `Ctrl+L`              |
| Reload              | `Ctrl+R`              |
| Copy Clean URL      | `Ctrl+Shift+C`        |
| Toggle sidebar      | `Ctrl+Shift+B`        |

## Project Structure

```text
TankWeb/
├── main.js
├── preload.js
├── shell.html
├── shell.js
├── package.json
└── README.md
```

## Roadmap

- Profiles and ephemeral sessions
- Built-in tracker blocking
- Command palette
- Split view
- Reader mode
- Offline AI tools
- Notes and clipboard history

## License

MIT
