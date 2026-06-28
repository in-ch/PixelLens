# PixelLens Privacy Policy

_Last updated: 2026-06-10_

PixelLens is a browser extension for overlaying design mockups on web pages.

## Data we collect

**None.** PixelLens does not collect, transmit, sell, or share any personal data,
browsing history, or usage analytics.

## Data stored locally

- Mockup images you add (file, paste, drag & drop, or Figma import) and your
  preferences (opacity, position, theme, language) are stored in your browser's
  `chrome.storage.local` only. They never leave your device except as described below.
- If you use the Figma import feature, your Figma Personal Access Token is stored
  in `chrome.storage.local`. It is sent **only** to `api.figma.com` to fetch the
  frame you requested, and never to the developer or any third party.

## Network requests

The only network requests PixelLens makes are to the official Figma API
(`api.figma.com`) and Figma's image CDN, and only when you explicitly paste a
Figma frame link. No other requests are made.

## Permissions

- `activeTab` / `scripting` — inject the overlay panel into the current tab when
  you click the toolbar icon.
- `storage` / `unlimitedStorage` — store your mockups and preferences locally.
- Host access to `api.figma.com` and Figma's image CDN — Figma import only.

## Contact

Questions: please open an issue at https://github.com/in-ch/pixellens/issues
