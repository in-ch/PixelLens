# PixelLens — MV3 Chrome Extension

An extension that overlays design mockups on web pages for pixel-perfect review.
v0.1.0, a real implementation of the `../DESIGN.md` design and the `../mockup.html` mockup.

## Installation (developer mode)

1. Go to `chrome://extensions` in Chrome
2. Turn on **Developer mode** in the top right
3. Click **Load unpacked** → select this `extension/` folder
4. Click the PixelLens icon in the toolbar on any web page (or `Alt+Shift+P`)

## Implemented features

| Feature | Status |
|---|---|
| Add mockup — file picker / drag & drop / clipboard paste (⌘V) | ✅ |
| Multiple layers + breakpoint slots (switch by clicking a chip, auto-activated on resize) | ✅ |
| Opacity · X/Y · scale · invert · hide · nudge pad | ✅ |
| Blend modes — Normal / Difference / Onion Skin | ✅ |
| Drag-move toggle (drag the overlay directly) | ✅ |
| Distance measurement (click two points, Esc to exit) | ✅ |
| Eyedropper — EyeDropper API, copy HEX | ✅ |
| Keyboard — panel focus: arrow keys/[ ]/D/O/H · page focus: Alt+combinations | ✅ |
| **Cross-tab layer sharing** — all tabs/sites see the same layers, and a change in one tab (add/move/delete) is reflected in other tabs in real time (single chrome.storage key + onChanged sync) | ✅ |
| Rename a layer — double-click the name part → inline input (Enter to confirm, Esc to cancel, isolated from the selection toggle) | ✅ |
| Reorder layers — card drag and drop (the only feedback is the dragged card going semi-transparent) | ✅ |
| Unlimited layers — the grid shows up to 3 rows, then scrolls | ✅ |
| Dark/light theme, mini toolbar | ✅ |
| **Multilingual UI** — English by default, cycle through English/Korean/Japanese via the ⋯ menu → Language | ✅ |
| **Center-alignment band** — center the mockup horizontally at its original size on a band the width of the viewport (X is an offset from center). Re-click the active card = deselect (hide the overlay) | ✅ |
| Fit window size (manual) — match the window size to the mockup width via the ⤢ button in the Position section | ✅ |
| **Figma URL import** — paste text containing a frame link (with node-id) and it fetches the mockup via the API and adds it as a layer (fetched at @2x with scale auto-set to 50%) | ✅ |

## How to use Figma import

1. Generate a token at [Figma Settings → Security → Personal access tokens](https://www.figma.com/developers/api#access-tokens)
   (File content **read** permission is enough)
2. Save it under the panel ⋯ menu → **◇ Figma token settings** (one time only — if you paste a link without a token, the input field appears automatically)
3. Select a frame in Figma and copy the link (`⌘L`) → press `⌘V` on the page where the panel is open
   - The link must contain a `node-id` (automatically included when you copy after selecting a frame/node); it's recognized even when mixed into a sentence
   - Private files require viewing access on the token's account
   - Very large frames (tens of MB at @2x) may fail due to the message size limit — on failure, the reason is shown in the panel

## Structure

- `manifest.json` — MV3, permissions: activeTab · scripting · storage · unlimitedStorage,
  host permissions: api.figma.com · Figma image CDN (S3)
- `background.js` — service worker. Injects/toggles the content script on toolbar click, proxies fit window size (⤢)
- `content.js` — Shadow DOM panel (page CSS isolation) + document-coordinate overlay + all UI/logic

## Known limitations

- Does not work on pages where extension injection is forbidden, such as `chrome://` and the Web Store
- **While a layer is active, `Alt+←/→` is used to move the overlay** — this replaces the browser's
  back/forward shortcuts on Windows/Linux (restored when you close the panel with ×)
- Storage uses a single globally shared key — separate per-site/per-URL storage (project scope) is on the roadmap.
  Older (per-URL) saved data is **all merged** into the shared storage the first time you open the panel
- If you edit in two tabs at once, the **last save wins** (no per-layer merging)
- To use it on `file://` pages, you need **"Allow access to file URLs"** in the extension's details settings
- **⤢ Fit window size (manual) works by resizing the browser window** — Chrome has no extension API to open
  DevTools (device emulation). If the mockup is wider than the monitor, it only fits up to the screen limit and the panel
  shows a notice. A mockup exported at Retina @2x matches exactly in CSS px if you set the scale to 50%.
  It works based on 100% page zoom, and in macOS full screen (Spaces) you may need to press ⤢ once more
- Since the default alignment is "viewport center," the X coordinate is an **offset from center** (0 = center)
