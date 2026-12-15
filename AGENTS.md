# AGENTS.md — TokenBridge 專案協作規範

本文件定義開發與 AI 協作之工程邊界與品質基準，產品與欄位規格見 [開發規格書](docs/design_token_previewer_spec.md)。

## 1. 技術棧與紀律

- **技術棧**：Vue 3（`<script setup lang="ts">`）、TypeScript（Strict）、Pinia、Tailwind CSS v4、GSAP、`motion-v`、Vitest（預留 `@supabase/supabase-js`）。
- **套件管理**：一律使用 `pnpm`，不混用其他套件管理器產生額外 lockfile。

## 2. 型別、安全與雲端邊界

- **嚴禁 `any`**：ESLint 啟用 `@typescript-eslint/no-explicit-any: "error"`，型別須明確定義於 `src/types/` 或模組內。
- **防 XSS**：使用者輸入、URL 參數與外部字串一律採 `{{ ... }}` 插值，禁止 `v-html`。
- **機密與降級**：禁止寫死金鑰或提交 `.env`（僅於 `.env.example` 維護欄位）；未設 Supabase 變數時須維持純前端完整可用。
- **雲端邊界（`v2.0` 啟用時）**：Mapper 集中於 `src/services/`（補齊 `primaryTextMode ?? 'light'` 與進階 Token 預設值）；禁止跨房全表 `SELECT`，建房／讀房經 `create_room`、`get_room_proposals` RPC，並維持 `set_final_proposal` 列鎖與 `tokens` JSONB 檢查（見 `docs/supabase_schema.sql`）。

## 3. 切版、演算法與無障礙原則

- **彈性切版與隔離**：預覽元件不寫死高度、允許換行並採無單位行高；舞台以 `--preview-*` 隔離外殼，`secondary` 僅用於非正文元素，匯出轉標準 13 變數。
- **RWD 與鍵盤**：桌機／`375px` 切換採 Tailwind v4 `@container`（免 `iframe`）；小螢幕採主舞台＋半高抽屜；互動元件須支援鍵盤操作與清晰 Focus Ring。
- **WCAG 與動效**：5 組配對檢核＋零相依 OKLCH 二分搜尋、雙底色聯立求解與主色字色優先建議；支援 Undo 保護、遵循 `prefers-reduced-motion`，避免高頻影格觸發非必要 VDOM 重繪或強制重排。

## 4. `v1.1` 範圍守門（Out of Scope）

暫不於 `v1.1` 主動實作：帳密／OAuth 與提案事後覆寫、多主題切換與跨明暗混搭（獨立 `onBackground`/`onSurface`）、`v1.2` 多版型與自訂品牌、`v2.0` 雲端建房與投票。

## 5. Git 紀律

- 里程碑開獨立分支開發，以 Conventional Commits（`feat`/`fix`/`chore`/`docs`）小步提交；合併 `main` 定案後再打 tag。
- 每次 commit 前須通過 `pnpm typecheck`、`pnpm lint`、`pnpm format:check`、`pnpm test`；未經要求不主動 `git push` 或執行破壞性 Git 操作。
