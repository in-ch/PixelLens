# PixelLens

Pixel-perfect design overlay for Chrome. Compare your Figma mockups against the
live page with blend modes, a distance ruler, and an eyedropper — right in the browser.

![PixelLens demo](store/pixellens-demo.gif)

## Why

Eyeballing "is this 4px or 8px off?" between a mockup and the implemented page is
slow and error-prone. PixelLens overlays the design directly on the running page so
you can flip between **Normal / Difference / Onion Skin** blend modes, measure
distances, and sample colors without ever leaving the tab.

## Features

- **Add mockups** — file picker, drag & drop, or clipboard paste (⌘V)
- **Figma URL import** — paste a frame link and it fetches the mockup via the Figma API
- **Blend modes** — Normal / Difference / Onion Skin for instant diffing
- **Adjust** — opacity, X/Y position, scale, invert, hide, nudge pad
- **Distance ruler** — click two points to measure
- **Eyedropper** — sample any pixel and copy the HEX
- **Multiple layers + breakpoint slots** — auto-switch on resize
- **Cross-tab sync** — layers are shared live across all tabs
- **Dark / light theme** and **multilingual UI** (English / 한국어 / 日本語)

See [`extension/README.md`](extension/README.md) for the full feature list and usage notes.

## Install (developer mode)

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** → select the [`extension/`](extension/) folder
4. Click the PixelLens icon on any page (or press `Alt+Shift+P`)

## Build

`build.sh` minifies the source with esbuild and packages a `dist/` zip ready for the
Chrome Web Store:

```bash
./build.sh
```

Requires `node` / `npx` (esbuild runs automatically via `npx`).

## Privacy

PixelLens collects **no** personal data, browsing history, or analytics. Mockups and
preferences live in `chrome.storage.local`. The only network requests go to the
official Figma API — and only when you explicitly paste a Figma frame link.
See [`store/PRIVACY.md`](store/PRIVACY.md).

## License

[MIT](LICENSE) © in-ch
