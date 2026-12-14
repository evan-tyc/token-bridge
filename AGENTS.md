# AGENTS.md — TokenBridge 專案協作規範

本文件定義此倉庫在開發與 AI 協作時必須遵守的工程邊界與品質基準，詳細產品規格見 `docs/design_token_previewer_spec.md`。

## 1. 技術棧與環境限制

- **核心技術棧**：Vue 3（Composition API + `<script setup lang="ts">`）、TypeScript（Strict Mode）、Pinia、Tailwind CSS v4（`@tailwindcss/vite`）、Vitest、Supabase（`@supabase/supabase-js`）。
- **套件管理工具**：一律使用 `pnpm`，不混用 `npm` 或 `yarn` 產生其他 lockfile。

## 2. 程式碼與型別紀律

- **嚴禁 `any`**：ESLint 已啟用 `@typescript-eslint/no-explicit-any: "error"` 與嚴格 `tsconfig`，所有資料與事件型別須明確定義於 `src/types/` 或模組內。
- **防 XSS 原則**：所有來自使用者輸入、URL 參數或 Supabase 的字串顯示一律使用 Vue 模板文字插值（`{{ ... }}`），禁止使用 `v-html`。
- **前後端資料轉換與 RPC 收口**：Supabase snake_case 欄位與前端 camelCase 介面必須集中於 `src/services/` 的 Mapper 層轉換（讀取 `tokens` 時須為 `primaryTextMode` 補上預設值 `'light'`，並為 `fontFamily`、`spacingDensity`、`shadowElevation` 補上預設值）；禁止開放跨房全表 `SELECT`，跨房讀取與建房一律經 `create_room` 與 `get_room_proposals` RPC。建房產生格式固定為 `tb-<8碼>` 或 `<代稱>-<6碼>`（資料庫強制至少 8 碼 `^[a-z0-9][a-z0-9-]{7,31}$`）；加入房間時須智慧解析純代碼或整串 `?room=` 網址、轉小寫後以 `^[a-z0-9][a-z0-9-]{2,31}$` 驗證；送出前須驗證必填字串與合法 Hex 色碼。資料庫端 `set_final_proposal` 須先鎖 `rooms` 列序列化，且 `theme_proposals.tokens` 具 JSONB 物件型別與 4KB 上限檢查。

## 3. 切版、演算法與無障礙（A11y）原則

- **彈性切版**：預覽元件高度不可寫死；按鈕與導覽列須允許自動換行；行高採用無單位倍數（如 `1.5`）。
- **作用域隔離與變數命名**：預覽舞台採局部專屬前綴 CSS 變數（如 `--preview-*`）隔離編輯器本體樣式，匯出時再轉為標準 Tailwind v4 `@theme` / `:root` 命名（`--color-primary`、`--color-secondary`、`--color-background`、`--color-surface`、`--color-text-primary`、`--color-text-muted`、`--color-on-primary`、`--radius-base`、`--text-base`、`--font-sans`、`--spacing`、`--shadow-card`、`--border-card`）；`secondary` 輔色僅用於非正文承載元素以免繞過 5 組 WCAG 檢核。
- **容器查詢與小螢幕 RWD**：桌機（`100%`）與手機（`375px`）預覽切換須使用 Tailwind CSS v4 原生 `@container` 控制排版，不使用 `iframe`。小螢幕（`< lg`）採預覽舞台常駐＋底部半高抽屜（約 `55%` 高度、附展開／收合鈕、新增提案表單改採 Modal 避開虛擬鍵盤、窄螢幕隱藏模擬切換鈕並附提示）。
- **WCAG 檢核與 OKLCH 一鍵修正**：展開 5 組核心配對；一鍵修正必須使用零外部相依的 OKLCH＋sRGB 色域收斂（Gamut Mapping）二分搜尋與雙底色聯立求解；主色按鈕採漸進式揭露 `primaryTextMode` 並依試算結果採智慧優先級（僅紅燈時揭露，切換字色可過 AA 才推薦切換，否則僅推 OKLCH 調色；主色異動須同步重驗防呆）。
- **互動防呆與鍵盤操作**：套用起手色票／他人提案／一鍵修正須提供極簡復原（Undo）保護草稿；提案庫提供手動重整與切回前景／開抽屜 15 秒節流同步（不覆蓋左欄草稿）。控制滑桿、半高抽屜、提案卡片與匯出彈窗須支援 `Tab`、方向鍵、`Enter` 與 `Esc`，並保留清晰 Focus Ring。

## 4. 優雅降級與機密保護

- **優雅降級**：當 `VITE_SUPABASE_URL` 或 `VITE_SUPABASE_ANON_KEY` 未設定時，不得阻斷首頁載入；本機調色、WCAG 檢核與匯出功能須可正常使用，僅雲端建房與投票操作顯示需設定 Supabase 的提示。
- **機密保護**：禁止將金鑰寫死於程式碼或提交 `.env`；僅於 `.env.example` 維護欄位名稱。

## 5. `v1.1` 範圍守門（Out of Scope）

以下後續版本與 P2 項目暫不於 `v1.1` 實作，除非明確調整規格，否則不要主動加入：

- 帳密／OAuth 登入與提案內容事後編輯覆寫
- 淺色／深色／高對比多主題模式切換，以及深背景＋白卡片等跨明暗基調混搭（獨立 `onBackground`／`onSurface` 文字色）
- 多版型情境預覽與自訂品牌名稱（`v1.2`）
- 雲端建房／提案庫／投票定案與 `LocalStorage` 最近房間紀錄（`v2.0`，原 `v0.5` 封存）

## 6. Git 版本控制與提交紀律

- **分支流程**：每個里程碑（`v0.1`～`v1.0`）從 `main` 開獨立分支（例：`feat/v0.1-workbench`），開發與驗證皆在分支上完成，經使用者驗收確認後再合併回 `main`。
- **提交格式與粒度**：採 Conventional Commits（`feat` / `fix` / `chore` / `docs`），按可獨立驗證的模組小步提交，不把整個里程碑塞成單一巨型 commit。
- **提交前門檻**：每次 commit 前須通過 `pnpm typecheck`、`pnpm lint`、`pnpm format:check`、`pnpm test`。
- **標籤與遠端邊界**：合併回 `main` 且確認定案後才打語意化里程碑 tag（如 `v0.1.0`）；未獲明確要求不主動 `git push`，亦不執行未確認的破壞性 Git 操作。
