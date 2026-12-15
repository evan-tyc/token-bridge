# TokenBridge 設計對齊工作台 — 開發規格書

> **定位**：通用型 Design Token 即時預覽與對齊工具（預設「臺中市政府青年局」示意情境，非官方網站），在同一畫布驗證色彩、尺寸、材質與 WCAG 2.1 規範，並輸出標準設計系統檔案。

## 1. 產品閉環

- **`v1.1.0` 純前端工作台（已完工）**：即時調整樣式 → WCAG 檢核與無障礙模擬 → 本機書籤比對 → 免後端分享與多格式匯出。
- **`v2.0` 雲端協作（規劃中）**：雲端建房、提案庫投票與房內唯一定案。

## 2. `v1.1` 現行規格契約

> 實作細節以原始碼與測試為唯一真相來源，本節定義領域不變量與對外契約。

### 2.1 Token 模型、風格材質與歷史

- **編輯範圍**：6 色（`primary`、`secondary`、`background`、`surface`、`textPrimary`、`textMuted`；`secondary` 限非正文元素）、`primaryTextMode`（`'light' | 'dark'`）、`radiusPx`（`0–24px`）、`fontSizeBasePx`（`14–18px`）、字體（系統黑體 / `Inter` + `Noto Sans TC` / `Noto Serif TC` / `Chiron GoRound TC`，後兩者按需載入並向下相容 `huninn`）、間距密度（`compact` `3px` / `comfortable` `4px` / `spacious` `5px`）與表面材質（`flat` / `soft` / `elevated`，含表面邊界清晰度檢核）。
- **起手風格與歷史**：內建 4 組全項通過 AA 之起手風格（`A · 群青`、`B · 赤陶`、`C · 松綠`、`D · 墨夜`）；所有寫入進入 30 步 Undo/Redo（同欄位 `600ms` 合併），支援 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`／`Ctrl+Y` 與 4 秒復原 Toast。

### 2.2 視覺隔離、RWD 與台灣 2.1 AA 模擬

- **外殼與舞台**：編輯器採無色偏 Swiss Monochrome 深／淺雙色外殼（`<head>` 同步讀取 `localStorage` 與 `prefers-color-scheme` 防閃爍），與 `--preview-*` 舞台及 Undo 完全解耦；預覽區包含導覽列、活動卡片、迷你表單與狀態條，採彈性切版（不寫死高度、允許換行、無單位行高）。
- **視角與小螢幕**：桌機以 `@container` 切換寬幅／`375px`（免 `iframe`）；`< lg` 採主舞台常駐＋底部 Split Action Bar＋半高抽屜；Header `< sm` 維持單行工具列。
- **無障礙模擬（純預覽層）**：視覺濾鏡（正常 / Machado 2009 紅綠色弱 / 灰階 / `1.5px` 模糊）、WCAG 1.4.4 真實縮放（`100%` / `150%` / `200%`）與 WCAG 1.4.12 文字間距壓力（行高 `>= 1.5x` 保留 `1.6x`、段距 `2em`、字距 `0.12em`、詞距 `0.16em`）。

### 2.3 WCAG 2.1 檢核與 OKLCH 演算法

- **5 組核心配對**：`textPrimary`／`textMuted` 分別對 `background`／`surface`，以及主色按鈕字（`#FFFFFF` / `#0F172A`）對 `primary`；門檻 `< 4.5:1` 未通過、`>= 4.5:1` AA、`>= 7.0:1` AAA（無條件捨去兩位小數）。
- **OKLCH 求解**：純 TypeScript OKLCH 明度二分搜尋＋sRGB 色域收斂；文字色須同時滿足 `min(對 background, 對 surface) >= 4.5`。
- **雙底色衝突與主色按鈕**：當雙底色亮度分跨 `min < 0.175` 且 `max > 11/60` 時，提供「改為淺底／改為深底」雙方案聯立收斂；主色按鈕僅紅燈時漸進式揭露字色切換（可過 AA 才推薦切換，否則僅推 OKLCH 調主色）。

### 2.4 動效、書籤與導覽

- GSAP＋`motion-v` 實作視角切換機身變形、WCAG 掃描與數值滾動、書籤置頂與愛心粒子、彈窗／抽屜／Toast 轉場與主題圓形擴散，全域依循 `prefers-reduced-motion`。
- 本機書籤（`localStorage`，上限 12 筆）支援命名、套用、愛心、唯一置頂定案與受保護兩段式刪除；桌機 `?` 說明面板內提供 4 步聚光燈導覽。

### 2.5 分享連結與 4 格式匯出契約

- **URL 分享（`?t=v2`）**：13 段點號編碼（相容 `v1` 10 段），嚴格校驗範圍不靜默 clamp；合法進場不寫入歷史、首次修改清除 `t`，非法參數還原預設並清除。
- **13 個標準變數**：`--color-{primary,secondary,background,surface,text-primary,text-muted,on-primary}`、`--radius-base`、`--text-base`、`--font-sans`、`--spacing`、`--shadow-card`、`--border-card`。

| 格式 | 檔名 | 契約說明 |
| :--- | :--- | :--- |
| **`:root` CSS** / **`@theme`** | `tokens.css` / `theme.css` | 輸出完整 13 個標準 CSS / Tailwind v4 變數 |
| **Figma（W3C DTCG）** | `tokens.json` | 對齊 W3C DTCG 2025.10 與 Figma Variables Import（含 `com.figma.scopes`） |
| **Google Stitch** | `DESIGN.md` | 含 Front Matter、7 色、字階、`rounded`、`spacing`、`Elevation` 與 WCAG/警告摘要 |

## 3. 真相來源索引

| 模組 | 職責 |
| :--- | :--- |
| [tokens.ts](../src/types/tokens.ts) / [tokens.ts](../src/constants/tokens.ts) | 核心型別、起手風格、字體／間距／材質定義與範圍 |
| [wcag.ts](../src/utils/wcag.ts) / [wcagAutoFix.ts](../src/utils/wcagAutoFix.ts) / [oklch.ts](../src/utils/oklch.ts) | WCAG 檢核、表面邊界警告與 OKLCH／雙底色求解 |
| [tokenExport.ts](../src/utils/tokenExport.ts) / [shareUrl.ts](../src/utils/shareUrl.ts) | 預覽變數映射、4 格式匯出與 `v1`/`v2` 網址編解碼 |
| [a11ySimulation.ts](../src/utils/a11ySimulation.ts) / [motion.ts](../src/utils/motion.ts) | 無障礙模擬計算與 GSAP／Motion 動效封裝 |

## 4. 後續規劃

- **`v1.2`**：多版型情境預覽（共 3 套版型）與自訂品牌名稱。
- **`v2.0`（DDL 見 [supabase_schema.sql](./supabase_schema.sql)）**：開頁匿名登入、未設定環境變數優雅降級、`create_room`／`get_room_proposals` RPC 收口（關閉跨房直接 `SELECT`）、最近 3 房記錄、樂觀投票與 `set_final_proposal` 列鎖定案、15 秒節流同步。
- **P2**：淺／深／高對比多主題模式與獨立 `onBackground`／`onSurface` 跨基調混搭。
