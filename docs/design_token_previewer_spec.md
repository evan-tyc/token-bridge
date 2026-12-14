# TokenBridge 設計對齊工作台 — 開發規格書

> **定位**：通用型 Design Token 即時預覽與團隊對齊工具（預設內建虛構「臺中市政府青年局」公部門示意情境，非官方網站亦與實際機關活動無關），讓設計與非設計成員在同一畫布即時驗證色彩、圓角、字級與 WCAG 無障礙對比度。

---

## 1. 產品定位與核心閉環

* **核心閉環（`v1.0.0` 純前端工作台）**：即時看懂樣式變化 → 自動擋下不符無障礙對比度的配色 → 一鍵分享配色連結並匯出程式碼／設計規範。
* **擴充閉環（`v2.0` 雲端協作里程碑）**：支援團隊雲端建房、提案庫投票定案與協作收斂。
* **解決痛點**：消除非設計背景成員對色碼與圓角的抽象理解落差、守住台灣政府網站 WCAG 2.1 AA 對比度與排版彈性門檻，並免除定案後手動抄寫或轉換設計規範的誤差。

---

## 2. 已完工基線：`v1.0.0` 純前端工作台規格（不變量與契約）

已發佈版本之實作細節以原始碼與測試為唯一真相來源，本節僅定義架構邊界、領域不變量與對外契約。

### 2.1 工作台互動與狀態契約

* **編輯範圍與語意約束**：左欄編輯 6 色（`primary`、`secondary`、`background`、`surface`、`textPrimary`、`textMuted`）、圓角（`radiusPx`: `0–24px`）與基準字級（`fontSizeBasePx`: `14–18px`）；`secondary` 僅用於非正文承載元素以免繞過 5 組 WCAG 檢核；成功／警告／錯誤狀態語意色由系統依 `surface` 明暗自動對應合格色階。
* **4 組內建起手色票**：提供 `A · 群青`（預設）、`B · 赤陶`、`C · 松綠` 與深色系 `D · 墨夜`，全項通過 WCAG AA（數值定義見 `src/constants/tokens.ts`）。
* **歷史與防呆**：所有 Token 變更透過統一寫入通道進入 30 步 Undo/Redo 堆疊（同欄位 `600ms` 連續滑動合併為單步），Header 提供「復原／重做／重設」並支援全域 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`／`Ctrl+Y`（避讓文字輸入框）；批次套用／修正另附 4 秒自動收起之快捷復原 Toast（與歷史狀態解耦）。
* **`?` 說明面板**：Header 按鈕或非輸入框狀態按 `?` 開啟，首次開頁不主動蓋板彈出；`< md` 隱藏鍵盤快捷鍵區塊與快捷鍵提示文字，但保留實際鍵盤監聽。

### 2.2 視覺隔離、RWD 與台灣 2.1 AA 無障礙模擬

* **外殼與舞台分離**：工作台外殼採 Swiss Technical Console 100% 無色偏中性系統，避免同時對比效應干擾配色判斷；預覽舞台以局部 `--preview-*` 變數隔離並固定示範 4 類元件（迷你導覽列、活動卡片、迷你表單、狀態提示條），嚴守彈性切版（不寫死高度、允許換行、無單位行高）。
* **視角與裝置適配**：桌機採雙欄獨立捲動＋Tailwind CSS v4 `@container` 切換桌機（`100%`）／手機（`375px`）免 `iframe`（模擬視窗內部垂直捲動）；小螢幕（`< lg`）採主舞台常駐＋底部 Split Action Bar（可直達調色或 `02 無障礙檢核`）＋半高抽屜（支援展開／收合與 `Esc` 焦點還原）。
* **無障礙檢視模擬（預設收合、純預覽層、不影響 Token／Undo／匯出）**：
  * **視覺濾鏡**：正常／紅綠色弱（Machado 2009 `Deuteranopia` 完整矩陣）／全灰階／模糊（`1.5px`）。
  * **WCAG 1.4.4 真實文字縮放**：`100%` / `150%` / `200%`（以基準字級乘倍計算，不使用 `transform: scale()`）。
  * **WCAG 1.4.12 文字間距壓力測試**：行高 `>= 1.5x`（保留原 `1.6x` 不反向壓縮）、正文段距 `>= 2em`、字距 `>= 0.12em`、詞距 `>= 0.16em`。

### 2.3 WCAG 2.1 對比度檢核與 OKLCH 一鍵修正

* **5 組核心配對**：`textPrimary`／`textMuted` 分別對 `background`／`surface`，以及主色按鈕文字（依 `primaryTextMode` 取 `#FFFFFF` 或 `#0F172A`）對 `primary`；判定門檻 `< 4.5:1` 紅燈、`>= 4.5:1` AA、`>= 7.0:1` AAA。
* **演算法不變量**：採零外部相依純 TypeScript OKLCH 明度二分搜尋＋sRGB 色域收斂；修正文字色時須同時滿足 `min(對 background, 對 surface) >= 4.5`。
* **雙底色衝突修正**：當 `background` 與 `surface` 相對亮度分跨 WCAG AA 分水嶺（`min < 0.175` 且 `max > 11/60`）時，提供「統一淺底／統一深底」雙方案一鍵聯立修正（以改動 Token 少者優先，單步可 Undo）。
* **主色按鈕漸進式揭露**：僅紅燈時揭露；優先試算切換 `primaryTextMode` 是否過 AA，可過則主推切字色、次推 OKLCH 調主色，皆不過則僅推 OKLCH 調主色；主色異動即時重驗。

### 2.4 分享連結與 4 格式匯出契約

* **免後端 URL 分享**：採靜態乾淨網址策略，格式 `?t=v1.<primary>.<secondary>.<background>.<surface>.<textPrimary>.<textMuted>.<L|D>.<radius>.<fontSize>`（與未來 `?room=` 共存）；嚴格校驗範圍不靜默 clamp。合法進場採非歷史載入＋2.4 秒 Toast，首次改動僅清除 `t` 參數；非法參數還原預設並清除無效參數。
* **9 個標準匯出變數**：`--color-primary`、`--color-secondary`、`--color-background`、`--color-surface`、`--color-text-primary`、`--color-text-muted`、`--color-on-primary`、`--radius-base`、`--text-base`。

| 匯出格式 | 下載檔名 | 對齊規格與契約 |
| :--- | :--- | :--- |
| **`:root` CSS 變數** | `tokens.css` | 完整輸出 9 個標準 CSS 變數（支援複製與 Blob 下載） |
| **Tailwind v4 `@theme`** | `theme.css` | 完整輸出 9 個標準 Tailwind CSS v4 `@theme` 變數（支援複製與下載） |
| **Figma（W3C DTCG JSON）** | `tokens.json` | 對齊 W3C DTCG 2025.10 與 Figma 原生 Variables Import（含 `com.figma.scopes`） |
| **Google Stitch（`DESIGN.md`）** | `DESIGN.md` | 對齊 `google-labs-code/design.md` 規格，含 WCAG 2.1 AA 實測摘要（0 error / 0 warning） |

### 2.5 技術棧與真相來源索引

* **技術棧**：Vue 3（Composition API）+ TypeScript（Strict Mode）+ Tailwind CSS v4 + Pinia + Vitest（`package.json` 預留 `@supabase/supabase-js` 供 `v2.0`）。
* **程式碼真相來源**：型別契約 [tokens.ts](../src/types/tokens.ts)、起手色票與範圍 [tokens.ts](../src/constants/tokens.ts)、無障礙模擬 [a11ySimulation.ts](../src/constants/a11ySimulation.ts) 與 [a11ySimulation.ts](../src/utils/a11ySimulation.ts)、WCAG／OKLCH 演算法 [wcag.ts](../src/utils/wcag.ts)／[wcagAutoFix.ts](../src/utils/wcagAutoFix.ts)／[oklch.ts](../src/utils/oklch.ts)、匯出與分享 [tokenExport.ts](../src/utils/tokenExport.ts)／[shareUrl.ts](../src/utils/shareUrl.ts)。

---

## 3. 已完成里程碑摘要（`v0.1` – `v1.0.0`）

| 版本 | 核心交付成果 |
| :--- | :--- |
| **`v0.1`** | 最小互動工作台骨架、4 大預覽元件、`--preview-*` 隔離與 `:root` / `@theme` 複製 |
| **`v0.2`** | 5 組核心配對 WCAG 2.1 AA/AAA 紅綠燈檢核與單元測試 |
| **`v0.3`** | 3 組起手色票、草稿復原 Toast、桌機／`375px` `@container` 切換與小螢幕半高抽屜 |
| **`v0.4`** | 零外部相依 OKLCH＋sRGB 色域收斂一鍵修正、雙底色聯立求解與主色按鈕漸進式揭露 |
| **`v0.4.1`** | 桌機雙欄 App Shell、30 步 Undo/Redo 與快捷鍵、CAD 圓角放大鏡、雙底色衝突雙方案與抽屜錨點 |
| **`v1.0.0`** | 第 4 組深色起手色票（`D · 墨夜`）、台灣 2.1 AA 無障礙檢視模擬、免後端 `?t=` 分享與 4 格式複製／下載、`?` 說明面板與全站 RWD／A11y 總修封版 |

---

## 4. 後續版本規劃與待開發規格（`v1.1` / `v1.2` / `v2.0`）

### `v1.1`｜風格與材質、本機配色書籤、GSAP 動效與工作台深色主題（`M1`＋`M2` 已上線，`M3`／`M4` 待續）

* **風格與材質（常駐展開 `04` 面板｜`M1` 已完成）**：
  * **字體（4 選 1）**：系統預設黑體、`Inter` + `Noto Sans TC`（預設）、`Noto Serif TC`、`Chiron GoRound TC`（昭源環方，支援 `wght@400;600;700` 多字重以消除繁中標題粗體偽粗體模糊，清洗層向下相容舊值 `huninn`）；後兩者採按需動態注入 Google Fonts CSS2（首屏 0 阻塞、離線自動降級）。
  * **間距密度（3 選 1）**：`compact`（`3px` 基準 / `0.75x`）、`comfortable`（`4px` 基準 / `1x`，預設）、`spacious`（`5px` 基準 / `1.25x`），同步貫穿卡片、按鈕、輸入框與狀態條內距。
  * **表面材質（3 選 1）**：`flat`（線框：實線邊框・無陰影）、`soft`（微浮：淡框・柔陰影，預設）、`elevated`（立體：無框浮起・深陰影），依 `surface` 明暗自動對應邊框與陰影階層，並內建「表面邊界清晰度檢核」與一鍵切換線框建議。
  * **4 組起手風格聯動**：`A · 群青`、`B · 赤陶`、`C · 松綠`、`D · 墨夜` 套用時同步帶入各自字體、間距與表面材質，仍支援單步 Undo。
  * **匯出與分享契約**：`:root` 與 Tailwind v4 `@theme` 擴充至 13 個標準變數（新增 `--font-sans`、`--spacing`、`--shadow-card`、`--border-card`）；Figma JSON 維持原生 Variables Import 0 報錯（新增 `font.sans` string/`FONT_FAMILY` 與 `spacing.unit`、`spacing.base` number/`GAP`，陰影與邊框保留於 CSS/`@theme`/`DESIGN.md`）；Stitch `DESIGN.md` 移除 `spacing` 之 `omitted` 標記並補齊字體／間距／表面材質與邊界清晰度提示段落；`?t=` 統一編碼輸出 `v2`（13 段，圓體短碼維持 `h`）並向下相容解碼 `v1`（10 段）。
* **手機 Header 單行化**：`< sm` 隱藏品牌字標（保留 `sr-only` 與 `TB` 標誌），工具列維持單行靠右不換行。
* **本機配色書籤（`localStorage`，上限 12 筆｜`M1` 已完成）**：左欄與手機抽屜頂部採雙頁籤（`調色與檢核`｜`配色書籤`），支援自訂命名存檔、一鍵套用（可 Undo）、愛心標記、設為唯一定案並置頂、刪除，作為 `v1.1` GSAP 第 (3) 點載體並銜接未來 `v2.0` 雲端提案庫。
* **工作台完整深色主題（`M2` 已完成）**：工作台外殼採用 **Swiss Monochrome 純粹瑞士白墨（面板 `#1A1A1D`、點陣畫布 `#121214`、選中態 `#F4F4F5` 配深炭字 `#111113`）** 無色偏系統避免干擾調色，僅保留 `TB` 品牌標誌（與 favicon）在深淺雙模式統一採標誌橘 `#F27D16` 配深炭黑字 `#161616`；初次載入跟隨 `prefers-color-scheme`（`<head>` 同步初始化防閃爍），Header 常駐兩態切換鈕並記憶於 `localStorage`，與預覽 Token、Undo 及 `?t=` 完全解耦。
* **GSAP（含 Flip）互動動效與桌機導覽（`M3`／`M4` 待續）**：保留連續調色／滑桿 0 延遲並尊重 `prefers-reduced-motion`，專注 4 大離散轉場：(1) 桌機 ↔ 手機 `375px` 視角切換卡片 Flip 重排、(2) WCAG 一鍵修正後對比度數值滾動＋紅綠燈與色格高亮、(3) 本機配色書籤（及未來 `v2.0` 提案）「設為唯一定案」Flip 置頂＋愛心回饋、(4) 半高抽屜／彈窗／Toast 阻尼進退場；於桌機版（`>= lg`）`?` 說明彈窗內提供「開始 4 步互動導覽」聚光燈引導。（`M1`＋`M2` 完成後於實機畫面確認動效細節並安裝 `gsap`。）

### `v1.2`｜多版型情境預覽

* **多版型情境與自訂品牌名稱**：依真實資訊密度補齊「觀光市集與活動票券」、「專題專欄與市政誌」（共 3 套版型＋對應情境假字），並支援自訂預覽品牌名稱。

### `v2.0`｜Supabase 雲端協作完整版（解封原 `v0.5` 分支）

完整 DDL 與 RPC 策略見 [supabase_schema.sql](./supabase_schema.sql)，未設定 Supabase 環境變數時維持純前端優雅降級：

* **進場、建房與讀房（無公共 `demo` 房）**：
  * 未帶 `?room=` 開啟首頁進入本機試玩模式；一鍵建房呼叫 `create_room` 建立 `rooms` 紀錄（格式 `tb-<8碼>` 或 `<自訂英文代稱>-<6碼>`，DB 強制 `^[a-z0-9][a-z0-9-]{7,31}$`），不重整更新網址並保留手上草稿。
  * 加入房間支援智慧解析純房號、大小寫、空白或整串 `?room=` 分享網址，轉小寫並以 `^[a-z0-9][a-z0-9-]{2,31}$` 驗證後透過 `get_room_proposals` 單次驗證房間存在並取得提案與投票狀態；查無房間明確提示，空房維持當前畫布，有定案則優先載入；搭配 `LocalStorage` 記錄最近造訪的 3 個房間快捷入口。
* **房內協作與無痛局部同步**：
  * 支援前端關鍵字即時篩選、一鍵套用提案、雙向愛心投票（`toggle_proposal_vote` 樂觀更新＋失敗回滾）、僅原作者刪除自己提案（限原瀏覽器）、複製房間分享連結，以及全員可操作的「標記／取消唯一定案」（`set_final_proposal` 二次確認顯示該案 WCAG 檢核結果，定案自動置頂）。
  * 提案庫標頭附手動重整按鈕，並於 `visibilitychange` 或手機展開提案抽屜時搭配 15 秒節流靜默重拉 `get_room_proposals`（絕不覆蓋左欄草稿）；進房載入顯示卡片 Skeleton，讀取失敗提供重試鈕，送出鎖定防連點；手機端「新增提案表單」改採標準 Modal 避開虛擬鍵盤遮擋。
* **資料安全、權限邊界與 Mapper**：
  * 開頁自動匿名登入（Anonymous Sign-Ins）取得 `auth.uid()`；關閉 `rooms` 與 `theme_proposals` 跨房直接 `SELECT`，統一由 `SECURITY DEFINER` RPC 收口；提案採不可覆寫快照（僅新增與刪除）。
  * `theme_proposals.tokens` 限制 `jsonb_typeof(tokens) = 'object'` 與 4KB 上限；`set_final_proposal` 先鎖 `rooms` 列序列化再鎖目標提案，消除並發競態；前端 Mapper 集中轉換 camelCase / snake_case（補齊 `primaryTextMode ?? 'light'`）、送出前驗證必填與合法 Hex，顯示全面採 Vue 文字插值防 XSS。

---

## 5. P2 長期架構演進

* **多主題模式與跨基調混搭**：提供「純單套調色」或「淺色／深色／高對比多模式」可選切換（各自暫存草稿並於存檔記錄模式標籤），以及獨立 `onBackground`／`onSurface` 文字色以支援「深背景＋白卡片」等跨明暗基調混搭。
