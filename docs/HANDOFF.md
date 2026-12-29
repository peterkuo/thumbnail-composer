# 專案交接（thumbnail-composer）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- 產品：**YouTube 封面縮圖排版器 Thumbnail Composer**（Top 100 公投榜 #062｜攝影設計與繪畫工藝）
- 版本：`v001 · Beta`（`version.js` 維持 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta · by TaiOne`）
- 目標：以 80/20 純淨核心對標 Canva / PicsArt / Thumbnail Maker，移除 VIP 貼紙字體鎖與付費存圖牆，提供 100% 純前端離線 16:9（`1280×720`）YouTube 封面縮圖排版器：人物描邊發光、大字雙層外框、時間標籤安全區預覽、動態牆多尺寸預覽、2 MB 上限 JPG 自動壓縮直出與 JSON 專案備份還原。

## 使用者已確認的偏好、專案例外及原因
- 當次明確授權直接完成實作、自動化測試驗收、本機 Git 首次提交、填妥 `tools/directory-names.json` 18 語系名稱、登記 Local `catalog.mjs` 並釋放鎖。
- **GH 單線解耦**：本對話禁止執行 `gh repo create`、空等 `gh-throttle.mjs`、推送 GitHub 或修改 `webApps` 公開清單，統一交由「GH 發布員」後續單線建倉與發布。
- 介面設計對齊 `TASTE.md`：暖紙工作室低彩度美學、純線條 SVG 圖示（零 emoji 主控件）、開箱即有可拖曳與即時調光描邊的內建剪影範例、零上傳隱私底線。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：主頁面、4 分頁編輯器（文字／人物／背景／專案）、動態牆預覽 `<dialog>`、標準「？」說明 `<dialog>`。
- `style.css`：桌面雙欄（`1280×800`）與手機單欄（`390×844`）RWD 排版、安全區 `--top-gap`、RTL 支援、無 `@import`／`url()`。
- `composer.js`：純 Canvas 2D `1280×720` 繪圖引擎（離屏緩衝重用防 iOS Safari 爆記憶體、降採樣雙線性模糊替代 `ctx.filter`、徑向膨脹人物實線描邊＋柔和外光暈、輕量純色背幕去背、雙層文字外框與陰影、安全區疊層、拖曳 hit-test、PNG 與 ≤ 2 MB JPG 自動調質匯出）。
- `app.js`：狀態管理、4 款風格範本、25 步 Undo/Redo、拖曳吸附與方向鍵微調、損毀 `localStorage` 容錯（鍵名 `thumbnail-composer:state:v1`、`thumbnail-composer:lang:v1`）、圖片縮放載入（上限 1600px）、JSON 備份匯出與還原（含 schema 驗證）。
- `locales.js`：完整 18 語系翻譯（含 `en`、`zh-TW`、`zh-CN`、`de`、`ar` RTL 等）。
- `sw.js`、`site.js`、`download.js`、`versions.js`、`version.js`、`manifest.webmanifest`、`icons/`：沿用 `webapp-kit` 雙模式更新隔離、GoatCounter（`/thumbnail-composer/`）、離線單檔與歷史版本機制。

## 單檔離線版產生與驗收、授權和素材來源
- `offline.html` 由 `node tools/prepare-preview.mjs`（內部呼叫 `tools/offline.mjs`）產生，內嵌 CSS、JS 與完整 MIT 授權全文，不含 SW、統計與外部資源（僅白名單意見箱連結）。
- 圖示 `icons/app-{180,192,512}.png` 由 `tools/icons.mjs` 原創程式生成；內建範例人物剪影為 `composer.js` 原創向量繪製，零第三方素材／字型／CDN。
- 授權：MIT License（`© 2026 TaiOne`）。

## 本次更新的通用偏好與範本同步狀態
- 依據 `webapp-kit` 最新範本建立並保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md`。
- 已填妥 `tools/directory-names.json` 全 18 語系公開目錄名稱。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 測試清單（`webapp-kit/webApps.html`）：已登記並刷新（見本次交付回報）。
- GitHub 公開目錄（`webApps`）：**未發布／待 GH 發布員單線建倉、啟用 Pages 並投遞 `directory-queue`**。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預期儲存庫：`<owner>/thumbnail-composer`（公開、`main` 分支根目錄 Pages）
- 預期正式網址：`https://peterkuo.github.io/thumbnail-composer/`
- 當前狀態：**僅本機 Git `main` 提交，尚無遠端 `origin`**（待 GH 發布員處理）。

## 如何查核線上版本與本機待發布內容
- 尚未建倉推送，暫無線上版本；本機以 `git rev-parse HEAD`、`git status --short --branch` 與 `node tools/preview.mjs` 檢視 `v001 · Beta`。

## 統計、搜尋驗證及索引狀態
- `site.js` 已配置 GoatCounter 端點 `https://taione.goatcounter.com/count`，固定路徑 `/thumbnail-composer/`（僅於 `https://peterkuo.github.io/thumbnail-composer/` 正式站連線時發送，排除本機與離線檔）。
- 尚未上線，故無後台入帳紀錄與 GSC 驗證。

## 已測項目與結果、實機待測項目
- `node tools/verify.mjs`：**19/19 PASS**（含 18 語系完整性、18 語目錄名稱、`offline.html` 單檔純淨與白名單連結、SW 雙模式快取隔離、GoatCounter `/thumbnail-composer/` 參數隔離、歷史封存相容檢查、零孤兒互動控件）。
- `node ..\webapp-kit\tools\stability-lint.mjs thumbnail-composer`：**PASS（0 error, 0 warn）**。
- `node ..\webapp-kit\tools\stability-smoke.mjs thumbnail-composer`：**PASS（5/5 gates）**。
- 靜態與無頭瀏覽器（Headless Edge CDP）E2E 檢查（測完已刪除暫存腳本與截圖）：
  - JS `--check` 全數零語法錯誤、0 重複 `id`、0 寫死根路徑。
  - 桌面 `1280×800` 與手機 `390×844` 在 `en`、`zh-TW`、`de`、`ar`（`dir="rtl"`）下皆無水平溢位、主操作與匯出鈕清楚可見、0 `console.error` / `pageerror`。
  - 核心流程走通：切換範本、編輯主標文字、調整人物描邊粗細與外光暈顏色、切換安全區疊層、開啟 YouTube 動態牆多尺寸預覽、重整還原 `localStorage`、一鍵重設與 Undo 還原。
  - `JPG` 自動壓縮輸出實測：`113 KB`–`134 KB`（`Q92`，遠低於 YouTube `2.0 MB` 上限）。
  - `file://` 直接開啟 `offline.html` 可正常繪製與無溢位。
  - 截圖人工目檢並完成 4 項細部打磨：手機頂部工具列收斂單列不換行、手機 `重設` 與容量列同行對齊、字體與對齊分段器移除重複標籤並齊高、範例人物瀏海與眉型比例優化。
- 實機待測：iOS Safari / Android Chrome 加入主畫面預填名稱、實體相簿 HEIC/高畫素選圖記憶體表現、離線單檔儲存重開、剪貼簿圖片複製權限。

## 已知限制與下一步
- 輕量純色背幕去背適合棚拍或單色牆面，不替代 AI 複雜背景人像分割；使用者亦可直接上傳透明 PNG 取得完美人物描邊發光。
- 上傳照片僅於大小安全範圍內（單張 ≤ ~900 KB base64）納入 JSON 備份，且不直接塞入 `localStorage` 以避免瀏覽器容量爆掉。
- **下一步**：交由 **GH 發布員** 執行單線建倉、推送 `main`、啟用 Pages、線上驗收與投遞 `directory-queue`；日後欲轉正式版（移除 `Beta`）前再依規範執行 5 角色黑盒假人驗貨（Persona QA）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T16:02:19.812Z
- **GitHub 儲存庫**：https://github.com/peterkuo/thumbnail-composer（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/thumbnail-composer/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs thumbnail-composer --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。

## v003 回歸檢查

寬字型或德文介面下允許窄螢幕換行，檢查 360px 和 390px 不超出視窗。網頁與離線版都須可操作。
