# TokenBridge 設計對齊工作台

通用型 Design Token 即時預覽與無障礙檢核工作台，協助設計與非設計背景成員在同一畫布即時檢視色彩、圓角與字級變化，自動檢核 WCAG 2.1 對比度與無障礙呈現，並支援免後端分享與多格式匯出。

## 線上試玩 Demo

- **Live Demo**：https://evan-tyc.github.io/token-bridge/

> 目前以純前端模式運作（免登入、不需設定後端），已包含 `v1.0.0` 完整基線與 `v1.1` 風格與材質系統、本機配色書籤及工作台深色主題（M1＋M2）。

## 版本進度（目前進度：`v1.1` M1＋M2 已上線）

本專案採漸進式里程碑開發，詳細規格請見 [產品規格書](docs/design_token_previewer_spec.md)：

- **已上線（`v1.1` M1＋M2｜風格與材質、本機書籤與深色工作台）**：
  - **風格與材質（`04` 常駐展開面板）**：支援 4 種繁體中文免費字體（系統預設黑體、`Inter` + `Noto Sans TC`、`Noto Serif TC`、`Chiron GoRound TC` 昭源環方多字重圓體，後兩者按需動態載入 Google Fonts CSS2）、3 階間距密度（`compact` `3px` / `comfortable` `4px` / `spacious` `5px`）與 3 階表面材質（`線框` / `微浮` / `立體` 同步控制邊框與陰影並內建表面邊界清晰度檢核），4 組起手風格套用時完整聯動且全項寫入 30 步 Undo/Redo
  - **13 變數匯出與 `?t=v2` 分享連結**：`:root` CSS 與 Tailwind v4 `@theme` 擴充至 13 個標準變數（新增 `--font-sans`、`--spacing`、`--shadow-card`、`--border-card`）；Figma W3C JSON 新增原生相容的 `font.sans`（`FONT_FAMILY`）與 `spacing`（`GAP`）；Stitch `DESIGN.md` 補齊 `Spacing`、`Elevation` 邊框陰影與表面邊界清晰度提示；分享網址升級 `?t=v2`（13 段）並向下相容解析舊版 `v1`（10 段）
  - **本機配色書籤與雙頁籤側欄**：左欄與手機抽屜採「調色與檢核｜配色書籤」雙頁籤，支援 `localStorage` 儲存最多 12 組方案、自訂命名、一鍵套用（可 Undo）、愛心標記、唯一置頂定案與刪除
  - **工作台完整深色主題**：採 **Swiss Monochrome 純粹瑞士白墨（`#1A1A1D` 面板＋`#F4F4F5` 選中態）** 與無色偏深炭點陣畫布（`#121214`）避免干擾調色判斷，並於深淺雙模式統一保留標誌橘 `#F27D16` 的 `TB` 品牌標誌（與 favicon）；初次載入跟隨 `prefers-color-scheme`（含 `<head>` 防閃爍初始化），Header 提供一鍵切換並記憶於 `localStorage`，與預覽舞台 `--preview-*` 完全解耦
- **已完成基線（`v1.0.0` 純前端工作台）**：
  - **4 組起手色票與即時工作台**：6 組色彩 Token（雙軌選色器＋容錯 Hex 輸入）、圓角（`0–24px` 附 CAD 單角放大鏡）、基準字級（`14–18px`）與 4 組全項通過 WCAG AA 的起手色票（`A · 群青`、`B · 赤陶`、`C · 松綠`、`D · 墨夜` 深色系）
  - **30 步 Undo/Redo 與快捷鍵**：統一歷史記錄堆疊（同欄位 `600ms` 連續拖曳自動合併）、頂部「復原／重做／重設」按鈕、全域 `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` / `Ctrl+Y`，以及 4 秒快捷復原 Toast
  - **跨螢幕預覽與小螢幕 RWD**：預覽舞台採局部 `--preview-*` 變數隔離編輯器外殼，支援桌機（`100%`）／手機（`375px`）Tailwind CSS v4 `@container` 切換與模擬視窗獨立捲動；小螢幕（`< lg`）採主舞台常駐＋底部 Split Action Bar＋半高控制抽屜
  - **WCAG 5 組檢核與 OKLCH／雙底色衝突修正**：即時計算 5 組核心配對 AA / AAA 對比度紅綠燈；提供零外部相依 OKLCH＋sRGB 色域收斂一鍵修正、雙底色衝突「統一淺底／統一深底」雙方案修正，以及主色按鈕紅燈時智慧漸進式揭露深／淺字切換（同步輸出 `--color-on-primary`）
  - **台灣 2.1 AA 無障礙檢視模擬**：預覽舞台內建預設收合模擬工具列，支援視覺模擬濾鏡（正常／Machado 2009 紅綠色弱 `Deuteranopia`／全灰階／`1.5px` 輕度模糊）、WCAG 1.4.4 真實文字縮放（`100%` / `150%` / `200%`）與 WCAG 1.4.12 文字間距壓力測試
  - **免後端 URL 配色分享與 4 格式匯出**：支援靜態 `?t=` 分享連結（開頁自動載入、首次改色自動清除舊參數）與 `:root` CSS（`tokens.css`）、Tailwind CSS v4 `@theme`（`theme.css`）、Figma W3C DTCG JSON（`tokens.json`）、Google Stitch `DESIGN.md`（`DESIGN.md`）一鍵複製與下載檔案
  - **`?` 使用說明與快捷鍵面板**：Header 按鈕或非輸入框狀態按 `?` 鍵開啟說明面板（3 步快速上手、WCAG 檢核說明與快捷鍵速查）
- **後續路線（開發／規劃中）**：
  - **`v1.1` M3／M4｜GSAP（含 Flip）動效與桌機 4 步互動導覽**：導入視角切換 Flip 重排、WCAG 修正數值滾動、書籤定案置頂與愛心回饋、抽屜彈窗阻尼轉場，以及 `?` 面板內「開始 4 步互動導覽」聚光燈引導
  - **`v1.2`｜多版型情境預覽**：新增「觀光市集與活動票券」、「專題專欄與市政誌」多版型情境預覽，並支援自訂預覽品牌名稱
  - **`v2.0`｜Supabase 雲端協作完整版**：解封雲端建房（`create_room` / `get_room_proposals` RPC 收口與匿名登入）、團隊提案庫、雙向愛心投票（樂觀更新＋失敗回滾）、房內唯一定案（`set_final_proposal`）與 `LocalStorage` 最近造訪房間快捷入口

## 核心功能一覽

- **即時調色與跨螢幕預覽**：調整 6 組色彩、圓角、字級與風格材質（字體／間距／表面邊框與陰影），桌機端透過 Tailwind CSS v4 `@container` 切換桌機與手機（`375px`）預覽；工作台支援深／淺雙模式外殼切換，小螢幕採主舞台常駐搭配底部半高抽屜（手機端 Header 維持單行工具列）。
- **5 組 WCAG 對比度檢核與 OKLCH 修正**：涵蓋主／次文字對雙底色與主色按鈕配對檢核（AA / AAA），採用純 TypeScript OKLCH＋sRGB 色域收斂演算法進行雙底色聯立求解，支援雙底色極端對立衝突雙方案修正，並在主色按鈕紅燈時漸進式揭露深淺字切換。
- **台灣 2.1 AA 無障礙模擬**：不更動 Token 數值即可在預覽層即時模擬紅綠色弱、全灰階、模糊視力、150% / 200% 真實文字放大與文字間距壓力測試，提前排除排版截斷與純靠色相傳達資訊的風險。
- **本機配色書籤、URL 分享與 4 格式匯出**：支援本機 `localStorage` 儲存比對多組配色方案、無須登入透過網址 `?t=v2` 參數分享目前配色（向下相容 `v1`），並可複製或下載 `:root` CSS、Tailwind CSS v4 `@theme`、Figma W3C DTCG JSON 與 Google Stitch `DESIGN.md` 4 種標準格式。

## 環境需求

- Node.js `>= 24.0.0`（專案根目錄附有 `.nvmrc`）
- pnpm `>= 10.0.0`

## 本機開發設定

1. 安裝相依套件：

   ```bash
   pnpm install
   ```

2. 啟動開發伺服器：

   ```bash
   pnpm dev
   ```

> `v1.0.0` 以純前端模式運作，無須設定任何環境變數即可完整使用全部功能；根目錄之 `.env.example` 與 `docs/supabase_schema.sql` 係預留給 `v2.0` 雲端協作里程碑使用。

## 常用指令

- `pnpm dev`：啟動 Vite 開發伺服器
- `pnpm build`：執行 TypeScript 型別檢查與正式環境建置
- `pnpm typecheck`：僅執行 `vue-tsc` 型別檢查
- `pnpm lint`：執行 ESLint 靜態檢查
- `pnpm format:check`：檢查 Prettier 排版格式
- `pnpm test`：執行 Vitest 單元測試

## 目錄結構

```text
├── docs/                  # 產品規格書、歷史審查紀錄與預留之 Supabase SQL Schema
├── src/
│   ├── components/        # 佈局外殼、控制面板、預覽舞台、匯出與說明彈窗
│   ├── constants/         # 起手色票、無障礙模擬常數與系統內建語意色
│   ├── services/          # 預留給 v2.0 Supabase 雲端協作服務與資料轉換層
│   ├── stores/            # Pinia 狀態管理（Token 歷史、本機書籤與工作台深色主題）
│   ├── types/             # 嚴格 TypeScript 型別定義
│   └── utils/             # WCAG 檢核、OKLCH 修正、按需字型載入、無障礙模擬、URL 分享與 4 格式匯出純函式
└── tests/                 # Vitest 單元測試與全站 Smoke 測試
```

## 示意資料聲明

預覽介面中呈現之機關名稱（如「臺中市政府青年局」）、計畫文案與補助金額等內容，皆為展示 UI 排版效果之示意假字，非官方網站亦與任何實際機關或活動無關。

## 授權條款

本專案採用 [MIT License](LICENSE) 授權。
