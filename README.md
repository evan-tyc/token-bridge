# TokenBridge 設計對齊工作台

通用型 Design Token 即時預覽與無障礙檢核工作台，在同一畫布即時調整色彩、尺寸與風格材質，自動驗證 WCAG 2.1 對比度並提供演算法修正、無障礙模擬與多格式匯出。

- **Live Demo**：[https://evan-tyc.github.io/token-bridge/](https://evan-tyc.github.io/token-bridge/)（`v1.1.0` 純前端免登入）

## 工程亮點

- **零相依 OKLCH 無障礙求解**：純 TypeScript 實作 OKLCH 明度二分搜尋＋sRGB 色域收斂，支援頁面／卡片雙底色聯立求解、跨明暗衝突雙方案收斂，以及主色按鈕深淺字智慧切換（[oklch.ts](src/utils/oklch.ts)、[wcagAutoFix.ts](src/utils/wcagAutoFix.ts)）。
- **樣式隔離、`@container` RWD 與無障礙模擬**：Swiss Monochrome 深淺無色偏工作台（`<head>` 防閃爍初始化）搭配 `--preview-*` 舞台隔離；免 `iframe` 以 Tailwind v4 `@container` 切換桌機／`375px` 視角，內建紅綠色弱（Machado 2009 矩陣）、灰階、模糊、150%/200% 真實縮放與間距壓力測試。
- **低重排高效能互動架構**：Pinia 核心狀態採 `shallowRef`＋30 步可合併（`600ms`）Undo/Redo 與 `WeakMap` 書籤 WCAG 快取；GSAP＋`motion-v` 驅動視角變形與 4 步聚光燈導覽，高頻影格直寫 DOM 避開 Vue VDOM 重繪並支援 `prefers-reduced-motion`。
- **多端匯出與靜態分享**：輸出 13 項標準變數（`:root` CSS、`Tailwind v4 @theme`）、Figma 原生 W3C DTCG JSON 與 Google Stitch `DESIGN.md`；支援免後端 `?t=v2`（相容 `v1`）分享連結、本機書籤（12 筆／定案置頂）與嚴格輸入驗證。

## 核心體驗

- **快速調色**：4 組通過 AA 的起手風格、6 色雙軌編輯、圓角（`0–24px` 附 CAD 放大鏡）、字級（`14–18px`）、4 種繁中字體（按需載入）、3 階間距與表面材質。
- **防呆與鍵盤操作**：5 組 WCAG 紅綠燈與表面邊界提示、`Ctrl/Cmd+Z` 復原、4 秒復原 Toast、本機草稿自動暫存（不覆蓋 `?t=` 分享連結且重設同步清除）、`?` 說明面板、4 步互動導覽與小螢幕半高抽屜。

## 客觀品質驗證

| 指標項目                                           | 實測表現                                             |
| :------------------------------------------------- | :--------------------------------------------------- |
| Lighthouse（Accessibility / Best Practices / SEO） | **100 / 100 / 100**                                  |
| Core Web Vitals（CLS 版面位移）                    | **0**                                                |
| 隱私與自動化測試                                   | 純前端本地運算（零上傳）、靜態檢查與 Vitest 全數通過 |

## 快速啟動

需求：Node.js `>= 24.0.0`（`.nvmrc`）、pnpm `>= 10.0.0`。

```bash
pnpm install && pnpm dev
```

| 指令                              | 用途                                       |
| :-------------------------------- | :----------------------------------------- |
| `pnpm dev` / `pnpm build`         | 啟動開發伺服器 ／ `vue-tsc` 檢查＋正式建置 |
| `pnpm typecheck` / `pnpm test`    | 型別檢查 ／ Vitest 單元與 Smoke 測試       |
| `pnpm lint` / `pnpm format:check` | ESLint 與 Prettier 檢查                    |

## 專案結構與路線圖

```text
src/
├── components/   # 外殼、控制面板、預覽舞台、匯出與引導彈窗
├── composables/  # 共用無障礙對話框焦點與捲動鎖定
├── constants/    # 起手風格、模擬常數與共用樣式
├── services/     # 預留 v2.0 Supabase 雲端服務與 Mapper
├── stores/       # Pinia 狀態（Token 歷史、書籤、工作台主題）
├── types/        # 嚴格 TypeScript 型別（禁用 any）
└── utils/        # WCAG/OKLCH 演算法、動效、分享與 4 格式匯出
```

後續規劃：`v1.2` 多版型情境與自訂品牌、`v2.0` Supabase 雲端建房與投票協作（詳見 [開發規格書](docs/TokenBridge_spec.md)）。

> 預覽中「臺中市政府青年局」等文案僅為 UI 排版示意假字，非官方網站。授權：[MIT License](LICENSE)。
