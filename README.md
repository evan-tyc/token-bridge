# TokenBridge 設計對齊工作台

通用型 Design Token 即時預覽與團隊對齊工具，協助設計與非設計背景成員即時檢視色彩、圓角與字級變化，自動檢核 WCAG 無障礙對比度，並支援匯出程式碼變數。

## 線上試玩 Demo

- **Live Demo**：https://evan-tyc.github.io/token-bridge/

> 線上展示版目前以本機試玩模式運行（免登入、不需設定後端），提供完整的即時調色、桌機／手機預覽、WCAG 檢核、OKLCH 一鍵修正與程式碼匯出體驗。

## 版本進度（目前版本：`v0.4.0`）

本專案採漸進式里程碑開發，詳細規格請見 [產品規格書](docs/design_token_previewer_spec.md)：

- **已完成（`v0.1` – `v0.4.0`）**：
  - 本機即時調色工作台（6 組色彩 Token、圓角 `0–24px`、基準字級 `14–18px`）與 3 組內建起手色票＋草稿復原（Undo Toast）
  - 預覽舞台與局部 `--preview-*` 樣式隔離，支援桌機／手機（`375px`）Tailwind CSS v4 `@container` 切換，以及小螢幕常駐預覽＋半高控制抽屜
  - 5 組核心配對 WCAG 2.1 AA / AAA 對比度紅綠燈檢核
  - 零外部相依 OKLCH＋sRGB 色域收斂一鍵修正（含雙底色聯立求解與主色按鈕深淺字漸進式揭露）
  - 一鍵複製 `:root` CSS 變數與 Tailwind CSS v4 `@theme` 設定區塊（含 `--color-on-primary`）
- **規劃中（`v0.5` – `v1.0`）**：
  - Supabase 雲端建房與提案庫（`create_room` / `get_room_proposals` RPC 收口與匿名登入）
  - 團隊提案雙向愛心投票（樂觀更新＋失敗回滾）與房內唯一定案協作

## 核心功能（MVP 藍圖）

- **即時調色與跨螢幕預覽**：調整 6 組色彩 Token、圓角與基準字級，桌機端透過 Tailwind CSS v4 `@container` 切換桌機與手機（375px）預覽；小螢幕採主舞台常駐搭配底部半高抽屜與彈窗表單，邊調邊看即時效果。
- **5 組 WCAG 對比度檢核與 OKLCH 修正**：涵蓋主／次文字對雙底色與主色按鈕配對檢核（AA / AAA），採用純 TypeScript OKLCH＋sRGB 色域收斂演算法進行雙底色聯立求解，並在主色按鈕紅燈時漸進式揭露深淺字切換（同步輸出 `--color-on-primary`）。
- **優雅降級與高熵房間協作（`v0.5+` 啟用）**：未設定 Supabase 環境變數時可完整使用本機試玩、檢核與匯出；設定後透過獨立 `rooms` 表、8 碼高熵房號與 RPC 收口機制開啟雲端建房、提案、雙向投票與唯一定案協作。
- **一鍵匯出**：支援複製 `:root` CSS 變數區塊與 Tailwind CSS v4 `@theme` 設定區塊（含 `--color-on-primary`）。

## 環境需求

- Node.js `>= 24.0.0`（專案根目錄附有 `.nvmrc`）
- pnpm `>= 10.0.0`

## 本機開發設定

1. 安裝相依套件：

   ```bash
   pnpm install
   ```

2. （選用）若需預先配置 Supabase 環境變數（雲端協作功能將於 `v0.5` 串接），可複製範本並填入設定：

   ```bash
   cp .env.example .env
   ```

   並於 Supabase 專案預備以下設定：
   - 於 `Authentication -> Providers` 開啟 **Anonymous Sign-Ins**
   - 於 `SQL Editor` 執行 `docs/supabase_schema.sql`

   > 若暫不設定 `.env`，系統仍會以本機試玩模式完整啟動調色、檢核與匯出功能。

3. 啟動開發伺服器：

   ```bash
   pnpm dev
   ```

## 常用指令

- `pnpm dev`：啟動 Vite 開發伺服器
- `pnpm build`：執行 TypeScript 型別檢查與正式環境建置
- `pnpm typecheck`：僅執行 `vue-tsc` 型別檢查
- `pnpm lint`：執行 ESLint 靜態檢查
- `pnpm format:check`：檢查 Prettier 排版格式
- `pnpm test`：執行 Vitest 單元測試

## 目錄結構

```text
├── docs/                  # 產品規格書、程式碼審查紀錄與 Supabase SQL Schema
├── src/
│   ├── components/        # 控制面板、預覽元件與匯出彈窗
│   ├── constants/         # 起手色票與系統內建語意色
│   ├── services/          # 預留 Supabase 服務與資料轉換層
│   ├── stores/            # Pinia 狀態管理
│   ├── types/             # 嚴格 TypeScript 型別定義
│   └── utils/             # WCAG 對比度計算、OKLCH 修正與變數匯出純函式
└── tests/                 # Vitest 單元測試
```

## 示意資料聲明

預覽介面中呈現之機關名稱（如「臺中市政府青年局」）、計畫文案與補助金額等內容，皆為展示 UI 排版效果之示意假字，非官方網站亦與任何實際機關或活動無關。

## 授權條款

本專案採用 [MIT License](LICENSE) 授權。
