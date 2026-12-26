# thumbnail-composer

Standalone static Web App (**Thumbnail Composer** / **封面縮圖排版器**, Top 100 #062) built on `webapp-kit`.

## Scope & Rules
- Strictly 100% client-side static web app: zero backend, zero login, zero ads, zero external runtime CDN, zero large AI models or FFmpeg.wasm.
- Canvas renders natively at YouTube `1280×720` (16:9) with reused offscreen buffers for iOS Safari memory safety.
- Uses downscale-upscale bilinear blur fallback instead of relying on `CanvasRenderingContext2D.filter`.
- Local auto-save uses `localStorage` key `thumbnail-composer:state:v1` (lightweight project config only; uploaded photos are not shoved blindly into `localStorage`) with corruption-safe schema validation and JSON backup export/import.
- Version display in header shows `v001 · Beta · by TaiOne` while `version.js` remains `const RELEASE = 'v001';`.
- Complete 18-language `locales.js` and `tools/directory-names.json`.
- GoatCounter statistics endpoint: `https://taione.goatcounter.com/count`, strictly scoped to `https://peterkuo.github.io/thumbnail-composer/`.
- MIT License (`TaiOne`), pen name plain text only.

## Release Workflow Exception (GH Single-Lane Decoupling)
- Local development completes implementation, verification, clean local `git commit` on `main`, `docs/HANDOFF.md` (marked pending GH publisher), local `catalog.mjs` registration, and lock release.
- GitHub repo creation, push, Pages enablement, and `directory-queue` submission are handled solely by the dedicated **GH 發布員** window.

## Commands
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
