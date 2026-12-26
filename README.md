# Thumbnail Composer

Free, offline-ready **16:9 YouTube thumbnail composer** (`1280×720`) with subject cutout outline stroke, outer rim glow, dual-layer outlined typography, and YouTube timestamp safe-zone preview — with zero paywalls, zero watermarks, zero uploads, and zero login.

Planned live URL (pending first GitHub Pages publish): `https://peterkuo.github.io/thumbnail-composer/`
Public directory: `https://peterkuo.github.io/webApps/`

## Features
- **16:9 WYSIWYG Canvas (`1280×720`)**: Direct mouse/touch dragging with snap-to-center guides, undo/redo (`Ctrl/⌘+Z`, `Ctrl/⌘+Shift+Z`), and arrow-key nudging.
- **Instant Starter Templates**: Open straight into an editable editorial thumbnail with 4 one-click presets (Editorial, Warm Vlog, Clean Guide, Split).
- **Subject Cutout Stroke & Rim Glow**: Works out of the box with the built-in studio silhouette or any uploaded PNG/photo. Includes optional solid-background chroma key removal (no large AI model downloads), rounded/circle masks, solid radial-dilation outline stroke, soft outer rim glow, mirror flip, and brightness/contrast/saturation controls.
- **Dual-Layer Outlined Big Typography**: Headline, subline, and top badge pill with true outer + inner strokes, drop shadow, solid or gradient fill, tilt, tracking/line-height, and 5 system font stacks.
- **YouTube Safe-Zone & Feed Preview**: Toggle bottom-right timestamp (`12:34`), red progress bar, and rule-of-thirds grid (automatically excluded on export). Preview legibility at `360px` desktop card, `168px` sidebar, and `110px` tiny mobile feed sizes.
- **Watermark-Free Local Export & Backup**: Export full `1280×720` PNG, auto-tuned JPG guaranteed under YouTube's `2 MB` upload limit, copy image to clipboard, or export/import JSON project backups.
- **18 Languages & Offline Single File**: Full 18-language UI (including RTL Arabic), downloadable standalone `offline.html` (`Ctrl+S` / `⌘S`), and installable PWA manifest.

## Privacy & Analytics
- All image decoding, editing, compositing, and exporting run strictly in your browser. Photos and thumbnails never leave your device.
- Settings auto-save locally in `localStorage`.
- When hosted on `https://peterkuo.github.io/thumbnail-composer/`, online page visits send one anonymous count to `https://taione.goatcounter.com/count` with fixed path `/thumbnail-composer/` (no URL parameters, no image/text data, excluded on localhost/offline/file://).

## Add to Home Screen
- **iPhone / iPad (Safari)**: Share → Add to Home Screen → Add.
- **Android (Chrome)**: Menu `⋮` → Install or Add to Home screen.

## Author & License
I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they'll bring Taiwan a little closer to your heart.

Licensed under the [MIT License](LICENSE).

## Local Development
Requires Node.js 22.15+ (or 24) and Git.

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
