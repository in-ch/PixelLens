# PixelLens — Design Document

> A pixel-perfect overlay Chrome extension that surpasses PerfectPixel (WellDoneCode)

## 1. Problem statement

PerfectPixel is a tool that overlays a design mockup image semi-transparently on a web page to verify markup accuracy, but it has the following limitations:

| PerfectPixel's limitations | PixelLens's improvements |
|---|---|
| Compare overlays by eye only (manual judgment) | **Diff blend** — instantly visualize the differing areas with a difference blend + Onion Skin blink comparison |
| Cumbersome image upload | Drag & drop, clipboard paste (⌘V), Figma frame URL import |
| Single viewport only | **Per-breakpoint overlay slots** (auto-switch Desktop/Tablet/Mobile) |
| Panel UI obscures the page | Collapsible floating panel + mini toolbar mode, freely movable |
| Inconvenient position fine-tuning | Arrow keys 1px / Shift+arrow 10px, direct coordinate input, snap guides |
| No comparison aids | Eyedropper (color comparison), distance-measuring ruler, grid/guidelines |
| Storage fixed to domain/URL | **Shared storage across all tabs/sites** + real-time sync |

## 2. Core features (in priority order)

### P0 — Core (achieve parity with PerfectPixel + some improvements)
- **Overlay management** *(parity)*: multiple overlays, opacity (0–100%), X/Y position, scale, invert
- **Input methods**: file picker *(parity)* / drag & drop / clipboard paste
- **Blend modes**: Normal · Difference (mismatches shown brighter) · Onion Skin (blink toggle)
- **Drag-move toggle** *(simplifies PerfectPixel's lock + click-through into a single toggle)*:
  - Default OFF = overlay fixed + click-through (operate the page as usual) — equivalent to PerfectPixel's "lock ON + pass-through ON"
  - ON = drag the overlay directly with the mouse (page clicks blocked); a drag-mode icon chip (✥, with tooltip) in the header signals that the mode is active
  - Keyboard arrow keys, nudge pad, and coordinate input are always allowed regardless of the toggle (fine-tuning)
- **Keyboard shortcuts**: arrow keys to move, `[`/`]` opacity, `D` diff toggle, `O` Onion Skin, `H` hide
  - Conflict-avoidance policy: single keys are active **only when the panel has focus**. While the page has focus, only `Alt+combinations` work, and all are ignored when an `input`/`textarea`/`select`/`contenteditable` is focused

### P1 — Differentiation
- ~~Auto Diff report~~ *(implemented in v0.1 then removed — because anti-aliasing differences between browser text rendering and the mockup image made the numbers of little practical value, so visual comparison is handled by the Difference/Onion blends instead)*
- **Breakpoint slots**: automatically match the corresponding mockup based on viewport width
- **Center-alignment band**: center the mockup horizontally at its original size on a transparent band the same width as the viewport (default behavior, X = offset from center). Re-click the active layer card = deselect → hide the overlay
- **Fit window size (manual ⤢)**: adjust the browser window size so viewport width = mockup width (`chrome.windows.update`, with window chrome thickness compensation — there's no extension API to open DevTools)
- **Measurement tools**: distance between two points (px), measure spacing between elements
- **Eyedropper (color picker)**: extract a color from anywhere on screen with the Chromium `EyeDropper` API → show HEX + auto-copy to clipboard, compare side by side with the mockup color

### P2 — Extensions
- **Figma URL import** *(implemented in v0.1)*: paste a frame URL (with node-id) → automatically fetch the mockup image
  - Implementation path: parse `file_key`·`node-id` from the URL → the background SW calls the Figma REST API `GET /v1/images/{file_key}?ids={node-id}&scale=2` (the content script is CORS-restricted) → download the returned PNG and add it as a layer via dataURL; since it's @2x, the scale is auto-set to 50%
  - Requires a per-user Figma Personal Access Token (set once via the ⋯ menu; if absent, an input field appears automatically on paste); private files require viewing access on that account
- ~~Export/import project settings for team sharing (JSON)~~ *(implemented in v0.1 then removed — simplified because the introduction of real-time shared storage across tabs made it rarely used)*

## 3. UI structure

```
┌─ Web page ───────────────────────────────────────┐
│                          ┌─ PixelLens panel ───┐ │
│   [Design overlay        │ [⋯][─][×] header     │ │
│    (semi-transparent,    │ ◉ Tabs: Overlay|Meas.│ │
│     draggable)]          │ · Layer card grid     │ │
│                          │   (+ Add new layer)  │ │
│                          │ · Opacity slider      │ │
│                          │ · X/Y/scale+nudge pad │ │
│                          │   (single row)        │ │
│                          │ · Blend mode          │ │
│                          │ · Drag-move/invert/hide│ │
│                          └─ Mini toolbar toggle ┘ │
└──────────────────────────────────────────────────┘
```

- **Header actions**: `⋯` menu (theme switch, language en/ko/ja, Figma token settings) · `─` collapse to mini toolbar · `×` close. Shortcuts are documented in the README (the help popover was removed in v0.1)
- **Multilingual UI**: English by default, dictionary-based (data-i18n) ko/ja switching — all labels, tooltips, status messages, and errors switch together (background errors respond as codes, the wording is decided by content's dictionary)
- **Layer card grid**: PerfectPixel-style thumbnail cards + a dashed "Add new layer" card. The active layer has an accent border and emphasized name, a × delete button on hover, rename by double-clicking the name (inline input, isolated from the selection toggle), reorder by dragging cards (insert before/after relative to the horizontal midline, with the only visual feedback being the dragged card going semi-transparent) (the actual implementation avoids nested interactives by making the card a div and separating select/delete into sibling buttons)
- **Empty state**: when there are 0 layers, the add card expands into a full-width hero ("Drag a mockup image or ⌘V") and the controls below are disabled — guiding the first action of a newly installed user (the actual disabling uses the `inert` attribute, which also blocks the keyboard)
- **Nudge pad**: ↑↓←→ buttons to the right of the X/Y/scale fields — click 1px, ⇧+click 10px, center ⌖ to reset position (same behavior as the keyboard arrow keys)
- **Floating panel**: top-right by default, movable by dragging, 296px wide, dark theme by default + switch to light theme via the ⋯ menu (no separate settings tab — saving, snap guides, etc. work automatically)
- **Mini toolbar**: a horizontal bar leaving only 5 icons when the panel is collapsed (includes an opacity wheel)
- **Status chip**: shows a ✥ icon chip in the panel header when drag-move is ON

## 4. Technical architecture (summary)

- Manifest V3, inject a Shadow DOM panel via content script (page CSS isolation)
- **Overlays are `position: absolute` layers in document coordinates** (synced with page scroll) + CSS `mix-blend-mode`. Only the panel and mini toolbar are `position: fixed`
- Storage: a single globally shared key in `chrome.storage.local` — all tabs/sites share the same layers and sync in real time across tabs via `storage.onChanged` (separating site/project scope is on the roadmap; old per-URL keys are auto-migrated)

## 5. Mockup scope

`mockup.html` — a single-file interactive mockup including the full panel UI (Overlay/Compare/Measure 3 tabs), the layer card grid, the nudge pad,
an overlay demo (opacity/blend/position/direct drag), the mini toolbar mode, the theme toggle,
and the eyedropper (EyeDropper API — actually functional).
The Compare tab numbers are an offset-based simulation. (In extension v0.1 the Compare tab was removed, so it differs from the mockup —
see the reason for removing Auto Diff in P1)
