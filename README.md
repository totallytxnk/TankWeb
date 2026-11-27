# TankWeb

**Custom Electron-based web browser built for privacy, session control, and power-user workflows**

TankWeb pairs a custom dark-mode browser shell (`BaseWindow` + `WebContentsView`) with Chromium under the hood.  
Each open tab runs in its own `WebContentsView` with clean IPC communication, giving you a fast foundation to layer in privacy controls, tab/session management, and local-first tools.

![Electron](https://img.shields.io/badge/Electron-45%2B-blue)
![Node](https://img.shields.io/badge/Node.js-LTS-green)
![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)

## Features (Current v0.1.0-alpha)

- **Multi-tab browsing** – create, switch, and close tabs from a dark vertical sidebar
- **Navigation controls** – Back, Forward, Reload, and URL bar with automatic `https://` prefixing
- **Responsive `WebContentsView` layout** – automatically resizes the shell and active page view on window resize
- **Sandboxed IPC architecture** – `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` via `preload.js`

## Requirements

| Component     | Notes                                      |
|---------------|--------------------------------------------|
| Node.js       | LTS (v24 or newer recommended)             |
| Git           | For version control and cloning            |
| Electron      | Installed via `npm install --save-dev electron` |

## Quick Start

```bash
# Clone the repo
git clone https://github.com/totallytxnk/TankWeb.git
cd TankWeb

# Install dependencies
npm install

# Run TankWeb
npm start
```

## Usage

1. Launch TankWeb with `npm start`.
2. Type a URL into the address bar and press **Enter** to navigate.
3. Click **+ New Tab** in the sidebar to open additional tabs.
4. Click a tab in the sidebar to switch views, or hover and click **×** to close it.
5. Use **←**, **→**, and **↻** in the top toolbar to move through tab history or reload.

## Project Structure

```text
TankWeb/
├── main.js         # BaseWindow, WebContentsView tab manager, and IPC handlers
├── preload.js      # Safe contextBridge API exposed to the shell UI
├── shell.html      # Dark sidebar + toolbar UI and tab renderer
├── package.json    # Project scripts and Electron dependency
└── README.md
```

## How It Works

Instead of modifying a raw Chromium C++ source tree from scratch, TankWeb uses Electron's `BaseWindow` and `WebContentsView` architecture:

1. `main.js` creates the `BaseWindow` and a full-window `shellView` (`shell.html`) for chrome controls
2. Each browser tab is a separate `WebContentsView` positioned beside the sidebar and below the toolbar
3. `preload.js` exposes controlled `ipcRenderer` methods (`createTab`, `switchTab`, `closeTab`, `navigate`, etc.)
4. Window `resize` and tab switch events recalculate bounds so the active page always fits cleanly

## Roadmap

- [ ] Separate profiles (`work`, `school`, `personal`) and auto-wipe ephemeral sessions on tab close
- [ ] Built-in ad & tracker blocker + live security radar side panel
- [ ] Safe connection lock (HTTPS enforcement) and clean link copier (strip tracking params)
- [ ] Download safety shield and identity/device masking
- [ ] Quick action search bar (`Ctrl+K`) and custom new-tab dashboard
- [ ] Side-by-side split screen and battery/memory tab sleeping
- [ ] Clutter-free reader mode, pop-out mini video player, and night mode site transformer
- [ ] Per-tab volume control + audio level visualizer and link/image hover previews
- [ ] Slide-out notepad + clipboard history, full-page screenshot/annotation tool, and screen-time/distraction blocker
- [ ] Private offline AI summarizer connected to a local model endpoint

## License

MIT – see [LICENSE](LICENSE).