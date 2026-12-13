# TokenBridge 設計對齊工作台 — 開發規格書

> **定位**：通用型 Design Token 即時預覽與團隊對齊工具（預設內建「臺中市政府青年局」公部門示範情境；預覽畫面中之機關名稱、計畫文案與數據皆為 UI 排版示意假字，非官方網站亦與實際活動無關），讓設計與非設計成員在同一畫布即時驗證色彩、圓角、字級與 WCAG 無障礙對比度，並於團隊投票定案後一鍵匯出程式碼變數。

---

## 1. 產品定位與核心閉環

* **核心閉環（`v1.0` 純前端工作台）**：**即時看懂樣式變化 → 自動擋下不符無障礙對比度的配色 → 一鍵分享配色連結並匯出程式碼與設計規範**。
* **擴充閉環（`v2.0` 雲端協作里程碑）**：支援團隊雲端建房、提案庫投票定案與協作收斂。
* **解決痛點**：消除非設計背景成員對色碼與圓角的抽象理解落差、守住台灣政府網站 WCAG 2.1 AA 對比度與排版彈性門檻、免除定案後手動抄寫 CSS 變數或轉換設計規範檔的誤差。

---

## 2. MVP 規格（必做核心）

### 2.1 畫面三區與互動規則

1. **左欄（控制面板＋WCAG 紅綠燈）**：
   * 採單一畫布編輯，調整 6 色（`primary`、`secondary`、`background`、`surface`、`textPrimary`、`textMuted`）、圓角（`radiusPx`: `0–24px`）、基準字級（`fontSizeBasePx`: `14–18px`），並提供 **4 組一鍵套用的起手色票**（2×2 排列，含 1 組深色系起手色票）。
   * 主色按鈕字色（`primaryTextMode`: `'light' | 'dark'`）預設採白字 `'light'`（`#FFFFFF`），不於一般狀態額外露出開關；僅當主色按鈕對比度亮紅燈時採**漸進式揭露**提供切換為深字（`#0F172A`）或調整主色明度的選項。
   * 成功／警告／錯誤三種狀態語意色由系統內建合格配色，不納入左欄調色盤；`secondary` 輔色在預覽元件僅用於非正文承載元素（如次按鈕外框／hover 淡底、活動標籤淺底搭配已檢核 `textPrimary` 文字、導覽列底線或裝飾強調），避免繞過 5 組 WCAG 檢核。
   * **30 步 Undo/Redo 歷史與快捷鍵（`v0.4.1` 升級）**：所有手動調色／圓角／字級、套用起手色票、WCAG 一鍵修正、重設預設值與後續 `v0.5` 套用他人提案，一律透過統一 `commitTokens` 寫入通道進入 30 步 Undo/Redo 堆疊（同欄位 `600ms` 滑動視窗內連續拖曳自動合併為單步，拖回起點自動抵消）；頂部 Header 常駐「復原／重做」雙按鈕（tooltip 預告下一步動作）與「重設」按鈕，全域支援 `Ctrl/Cmd+Z` 復原與 `Ctrl/Cmd+Shift+Z`／`Ctrl+Y` 重做並精準避讓文字輸入框；批次套用／修正後另附 4 秒自動收起之輕量快捷復原 Toast（與歷史狀態完全解耦，關閉或複製通知不清除歷史，歷史版本變動時自動收起過期快捷 Toast）。
2. **右欄主舞台（即時元件預覽）與小螢幕 RWD**：
   * 同專案 Vue 元件直接綁定 CSS 變數（免 `iframe`），毫秒級換裝；預覽舞台採**局部專屬前綴 CSS 變數**（例如 `--preview-primary`、`--preview-text-base`）注入預覽容器作用域，避免污染編輯器本體樣式。桌機寬度（`>= lg`）於上方切換桌機（`100%`）／手機（`375px` 置中模擬框），採 **Tailwind CSS v4 原生容器查詢（`@container`）** 控制排版；桌機與手機雙視角統一採**模擬視窗內部垂直捲動**（`preview-viewport-frame` 上限鎖定 `lg:max-h-full`、內層內容容器採 `lg:overflow-y-auto lg:overscroll-contain`、外層點陣畫布維持 `lg:overflow-hidden`），固定頂部示範識別欄並確保 `150%`/`200%` 文字縮放與 WCAG 1.4.12 間距壓力測試不致裁切。
   * **`v1.0` 無障礙檢視模擬工具列（預設收合；純預覽檢視層，不影響 Token 數值、Undo 歷史與匯出）**：預覽主列右側「無障礙模擬」開關鈕（`aria-expanded`，啟用中顯示項數徽章，全裝置可用）點擊展開單行模擬條（窄螢幕自動換行、`Esc` 收合並將焦點還給開關鈕），附「還原」一鍵重置；濾鏡、縮放與間距僅套用於受控網站內容層，示範視窗識別欄與捲軸維持清晰。
     * **視覺模擬濾鏡**：正常／紅綠色弱（`Deuteranopia` 完整矩陣，Machado 2009，同 Chrome DevTools）／灰階（抽離色相，檢查明度階層、主次按鈕權重與黑白列印，兼驗 WCAG 1.4.1）／模糊（`1.5px`，模擬未矯正視力或失焦投影）。
     * **WCAG 1.4.4 真實文字縮放**：`100%` / `150%` / `200%`（以 `基準字級 × 倍數` 真實計算，不使用 `transform: scale()`）。
     * **WCAG 1.4.12 文字間距壓力測試開關**：套用行高 `>= 1.5x`、段落間距 `>= 2x`、字距 `>= 0.12em`、詞距 `>= 0.16em`，驗證文字不截斷、不重疊。
   * **小螢幕（`< lg`）互動架構**：主舞台常駐於畫面上方，螢幕寬度不足時自動隱藏桌機／手機模擬切換鈕並以小字提示（於較寬螢幕開啟可切換雙視角）；底部固定 Split Action Bar（左側「調色與檢核」開啟抽屜並還原上次捲動位置、右側獨立紅／綠 WCAG 狀態鈕點擊開啟抽屜並跳過捲動記憶直達 `02 無障礙檢核`，且預留 `v0.5`「團隊提案」雙操作鈕擴充空間），點擊滑出約 `55%` 螢幕高度的**半高抽屜**（上半部維持即時預覽可見、重用原控制面板與提案列表元件、抽屜標題列狀態徽章亦為可點擊錨點並以容器內座標精準捲動不牽動外層視窗、頂部附展開／收合鈕、支援 `Esc` 關閉與焦點精準返回原觸發鈕）；「新增提案表單」改以標準彈窗（Modal）開啟以避開手機虛擬鍵盤遮擋。
   * 固定內建 4 大展示元件（切版紀律：高度不寫死、按鈕與導覽列允許自動換行、行高採無單位倍數如 `1.5`，為後續 P2 文字縮放預留彈性）：
     * **迷你導覽列**：品牌 `臺中市政府青年局`｜連結 `最新消息`、`補助計畫`、`青年創業`｜搜尋框 `搜尋補助或活動關鍵字`
     * **活動資訊卡片**：標籤 `創業補助`、`開放申請`｜標題 `2026 臺中青年創業孵化計畫徵件開跑`｜內文 `提供最高 50 萬元創業啟動金與一對一業師輔導，協助青年團隊完成商模驗證與市場落地。`｜主／次按鈕 `立即線上申請`、`查看申請簡章`
     * **迷你表單**：欄位標籤 `申請聯絡信箱`（提示 `name@example.com`）｜勾選 `我已閱讀並同意個人資料蒐集聲明`｜錯誤提示示範 `請輸入有效的電子郵件格式，以便寄發審查通知。`
     * **狀態提示條**：成功 `申請資料已送出，案件編號 #TC-20260412。`｜警告 `計畫書附件容量上限為 10 MB，建議先壓縮後上傳。`｜錯誤 `系統偵測到必填欄位尚未填寫完整，請檢查標示區塊。`
3. **底部／側邊抽屜（團隊提案庫 — `v2.0` 雲端協作里程碑，原 `v0.5` 封存規格）**：
   * **進場與分房（無公共 `demo` 房）**：未帶 `?room=` 開啟首頁即進入本機試玩模式；啟動卡提供「一鍵建房」（呼叫 `create_room` 建立極簡 `rooms` 紀錄，產生高熵代碼 `tb-<8碼英數>` 或強制附帶隨機碼的 `<自訂英文代稱>-<6碼英數>`，不重整更新網址並保留手上草稿）與「輸入代碼加入」（支援智慧解析純房號、大小寫、前後空白或整串含 `?room=` 的分享網址，擷取房號後透過 `get_room_proposals` 單次驗證房間是否存在並取得提案與投票狀態；若查無房間則明確提示代碼不存在，若為已建置空房則維持當前畫布等待第一筆提案，若有已定案版本則優先載入）。
   * **房內協作**：支援前端關鍵字即時篩選、一鍵套用提案、雙向愛心投票（點一下 `+1`、再點一下收回 `-1`）、刪除自己的提案（旁註提示僅限原瀏覽器刪除自己提案）、複製房間分享連結，以及房內全員可操作的「標記／取消唯一定案」（二次確認視窗同步提示該提案的 WCAG 檢核結果，定案自動置頂並顯示標籤）。另提供無痛局部同步：提案庫標頭附「重新整理提案」按鈕，並於視窗切回前景（`visibilitychange`）或手機展開提案抽屜時搭配 15 秒節流靜默重拉 `get_room_proposals`，且絕不覆蓋左欄草稿。
4. **免後端 URL 配色分享與 `?` 使用說明面板（`v1.0` 純前端工作台）**：
   * **匯出／分享整合彈窗**：頂部 Header 原主按鈕改名為「匯出／分享」（窄螢幕維持「匯出」）；彈窗最上方整合免後端 URL 配色分享區（唯讀網址輸入框點選自動全選＋「複製連結」鈕，共用 `clipboard` 工具與 `execCommand` fallback），採用 10 段點號分隔格式 `?t=v1.<primary>.<secondary>.<background>.<surface>.<textPrimary>.<textMuted>.<L|D>.<radius>.<fontSize>`（6 色去 `#` 固定 6 碼大寫輸出、解碼容錯大小寫，`L`/`D` 容錯大小寫，`radius` 嚴格檢查 `0–24` 整數、`fontSize` 嚴格檢查 `14–18` 整數，超界或殘缺不靜默 clamp 直接判非法，與未來 `v2.0` 的 `?room=` 不衝突）。採靜態乾淨網址策略：平時網址列保持乾淨；開頁遇合法 `?t=` 時以非歷史寫入載入（不寫入 Undo 堆疊、保留「重設」鈕可一鍵回到內建預設）並顯示 2.4 秒輕量 Toast「已載入分享配色連結」，使用者一旦首次修改即透過 `history.replaceState` 僅移除 `t` 參數（保留 `?room=` 或 `#hash` 等其餘參數）；若網址參數非法或殘缺，安全回落預設值、以 `history.replaceState` 清掉無效參數並顯示 Toast「分享連結格式無效或已損毀，已還原預設配色。」。下方 4 格式分頁採 roving `tabindex` 支援 `ArrowLeft` / `ArrowRight` / `Home` / `End`（手機採 `2×2` 避免水平溢出），底部下載按鈕固定顯示「下載檔案」。
   * **`?` 使用說明與快捷鍵面板**：Header 附 `?` 圖示按鈕（並支援於非輸入框狀態按 `?` 鍵開啟），全裝置採單一說明彈窗（3 步快速上手流程、WCAG 紅綠燈與一鍵修正說明、鍵盤快捷鍵速查表），首次開頁不主動蓋板彈出；在 `< md`（`< 768px`）隱藏「03 鍵盤快捷鍵速查」以及標題／副標／底部的鍵盤提示（「與快捷鍵」、「按 Esc 或」），實際鍵盤事件監聽照常保留。

### 2.2 WCAG 對比度檢核與一鍵修正

* **5 組核心配對**：
  1. `textPrimary` 對 `background`
  2. `textPrimary` 對 `surface`
  3. `textMuted` 對 `background`
  4. `textMuted` 對 `surface`
  5. 主色按鈕文字（依 `primaryTextMode` 取 `#FFFFFF` 或 `#0F172A`）對 `primary`
* **判定門檻**：`< 4.5:1` 亮紅燈警告；`>= 4.5:1` 綠燈通過 AA；`>= 7.0:1` 標示 AAA 高標準。
* **一鍵修正演算法（OKLCH＋sRGB 色域收斂）**：
  * 零外部相依純 TypeScript 實作：將目標色轉為人眼感知均勻的 **OKLCH** 色彩空間，鎖定色相（Hue）與彩度（Chroma），依底色明暗方向以二分搜尋調整明度（Lightness）至精準跨過 `4.5:1`，並於每個候選明度進行 **sRGB 色域收斂（Gamut Mapping）** 避免色相漂移。
  * **雙底色聯立求解與衝突雙方案修正**：修正 `textPrimary` 或 `textMuted` 時，同時滿足 `min(對 background 對比度, 對 surface 對比度) >= 4.5`；當 `background` 與 `surface` 相對亮度分站 WCAG AA 分水嶺兩側（`min(L_bg, L_surface) < 0.175` 且 `max(L_bg, L_surface) > 11/60`）導致單一文字色在數學上無法同時兼顧時，於檢核清單頂部呈現單一衝突提示與「統一淺底／統一深底」雙方案一鍵修正：各方案以既有合格文字作 anchor（無則分別對 `#0F172A`／`#FFFFFF` 達 `>= 10:1`）進行 OKLCH＋sRGB 色域收斂調整對立底色，並對不合規的主／次文字連動補齊色碼以保證 4 組文字配對 100% 通過 AA，依改動 Token 數少者優先排序（同數以淺底為主推），並支援透過既有 Undo Toast 單步完整還原。
  * **主色按鈕漸進式揭露、智慧優先級與狀態同步防呆**：當第 5 組配對 `< 4.5:1` 亮紅燈時，介面採智慧優先級判定：先試算切換 `primaryTextMode`（深字 `#0F172A`／白字 `#FFFFFF`）是否可直接通過 AA；若可通過則優先推薦「切換按鈕字色（保留品牌主色）」，並將「OKLCH 調整主色明度」列為次選；若深淺字皆未達 `4.5:1`，則僅提供「OKLCH 調整主色明度」（不顯示切換後仍為紅燈的無效選項）。當使用者手動變更 `primary` 導致目前 `primaryTextMode` 失效（例如切為 `'dark'` 後又改回深藍主色）時，即時重驗並觸發對稱的紅燈漸進式揭露；套用內建起手色票時同步重設為該色票定義的 `primaryTextMode`。

### 2.3 匯出格式（`v1.0` 4 種標準格式，支援複製與下載檔案）

匯出時統一輸出對齊 Tailwind CSS v4 `@theme` 命名慣例的標準變數清單（與預覽舞台的局部前綴變數分離）：`--color-primary`、`--color-secondary`、`--color-background`、`--color-surface`、`--color-text-primary`、`--color-text-muted`、`--color-on-primary`、`--radius-base`、`--text-base`。下列 4 種格式均支援**一鍵複製**與**純前端 Blob 下載檔案**（底部下載按鈕固定文案「下載檔案」）：

1. **`:root` CSS 變數區塊**（完整輸出上述 9 個標準變數，下載檔名 `tokens.css`）。
2. **Tailwind CSS v4 `@theme` 設定區塊**（完整輸出上述 9 個標準變數，下載檔名 `theme.css`）。
3. **Figma（W3C DTCG JSON）**（下載檔名 `tokens.json`）：對齊 **W3C DTCG 2025.10（Figma 原生 Variables Import）** 規格，採 `color.*`（7 色：`primary`、`secondary`、`background`、`surface`、`text-primary`、`text-muted`、`on-primary`）、`radius.base`、`text.base` 巢狀結構與 9 個標準 CSS 變數 1:1 對應；7 色採物件型 `$value`（`{ colorSpace: "srgb", components, alpha, hex }`），`radius.base` 與 `text.base` 採 `$type: "number"` 純數值並附帶 `$extensions["com.figma.scopes"]`（`["CORNER_RADIUS"]`／`["FONT_SIZE"]`）與 `$description`，直接相容 Figma 原生 Variables Import。
4. **Google Stitch（`DESIGN.md`）**（下載檔名 `DESIGN.md`）：對齊 **Google Labs 官方 `google-labs-code/design.md` 規格**，採單一真相來源與就近約束設計——上方 YAML front matter 僅使用官方白名單鍵（`version`、`name`、`description` 含 WCAG 2.1 AA 通過摘要、`omitted` 明確宣告略過 `spacing`/`motion`/`components`）；下方依無編號標準章節（`Overview`、`Colors`、`Typography`、`Shapes`、`Accessibility (WCAG 2.1 AA)`）輸出對應 `--color-*`/`--text-base`/`--radius-base` 的色彩禁忌、行高與縮放約束、雙層 `yaml` 區塊（`colors`、`typography`、`rounded`），以及動態 5 組 WCAG 2.1 AA 對比度實測與警示，經官方 `@google/design.md lint` 驗證 0 error / 0 warning，可直接匯入 Google Stitch 或交給 AI 寫碼工具使用。

### 2.4 內建 4 組起手色票（純前端，全項通過 WCAG AA）

| 範本名稱 | `primary` / `secondary` | `background` / `surface` | `textPrimary` / `textMuted` | `radiusPx` / `primaryTextMode` | 關鍵對比度驗算 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A · 群青**（預設） | `#1D4ED8` / `#0369A1` | `#F8FAFC` / `#FFFFFF` | `#0F172A` / `#475569` | `6px` / `'light'` | 主文對底 `17.06:1` (AAA)・次文對底 `7.24:1` (AAA)・主色配白字 `6.70:1` (AA) |
| **B · 赤陶** | `#C2410C` / `#0F766E` | `#FFFBF5` / `#FFFFFF` | `#1C1917` / `#57534E` | `12px` / `'light'` | 主文對底 `16.96:1` (AAA)・次文對底 `7.40:1` (AAA)・主色配白字 `5.18:1` (AA) |
| **C · 松綠** | `#15803D` / `#0E7490` | `#F6FAF7` / `#FFFFFF` | `#14261C` / `#4B5E52` | `8px` / `'light'` | 主文對底 `15.06:1` (AAA)・次文對底 `6.60:1` (AA)・主色配白字 `5.02:1` (AA) |
| **D · 墨夜**（深色系） | `#38BDF8` / `#818CF8` | `#0F172A` / `#1E293B` | `#F8FAFC` / `#94A3B8` | `10px` / `'dark'` | 主文對底 `17.06:1` (AAA)・次文對底 `6.96:1` / 對卡 `5.70:1` (AA)・主色配深字 `8.33:1` (AAA) |

### 2.5 介面視覺風格與預覽舞台規範（v0.1 設計基準）

* **使用與展示基準**：針對「團隊線上開會螢幕分享＋組員多裝置進房投票，並兼顧上台簡報 Demo」最佳化，重視螢幕分享壓縮下的線條清晰度，並維持 14 吋筆電一屏內同時看見調色、滑桿與 WCAG 檢核的單屏回饋迴圈。
* **工作台外殼（Swiss Technical Console — 精密校正儀表台）**：
  * **100% 無色偏中性系統**：純白工作區（`#FFFFFF`）、極淡中性灰底（`#F4F4F5` / `zinc-100`）、炭黑主字與結構線（`#18181B` / `zinc-900`）、次要灰字（`#52525B` / `zinc-600`）；外殼嚴禁彩色裝飾或擬物浮雕陰影，將彩色完全保留給右欄預覽舞台與 WCAG 紅綠燈，避免「同時對比效應」干擾配色判斷。
  * **建築細線與編號分區**：以清晰 `1px` 炭黑實線切分頂部列、左欄控制面板與右欄舞台（桌機採雙欄獨立捲動 App Shell）；左欄區塊採黑底白字等寬編號標頭（`01 色彩配置`、`02 無障礙檢核`、`03 圓角與字級`）。
  * **精密元件語彙**：Hex 色碼、`px` 數值與對比度比值全面使用 `font-mono tabular-nums` 防止拖拉抖動；元件圓角數值旁配置 `28×28` 1:1 左上單一轉角 CAD 放大鏡（`0–24px` 真實弧度無損預覽）；滑桿採深色細軌道＋白底炭黑框圓形推桿；狀態指示採極簡 LED 小圓點；視角與匯出格式採純黑反白分段切換器；操作提示採深炭黑反白 Toast。
  * **左欄 2×2 色票網格、雙軌輸入與整合彈窗**：預設色票區標頭為 `基準色卡`（`SWATCHES · 04`，鎖定標題列固定高度 `24px` 防止「自訂」標籤造成版面跳動），提供 `A · 群青`、`B · 赤陶`、`C · 松綠`、`D · 墨夜` 四組 2×2 切換——每張色卡採無彩色動態編號方標（未選中為淡灰底、選中亮起黑底白字搭配輕盈灰框）與底緣 70/30 雙色比例色帶；6 色採 2 欄緊湊網格（`主色`、`輔色`、`頁面底色`、`卡片底色`、`主文字`、`次文字`），每格皆採**雙軌輸入**——左側色塊點選開啟原生選色器，右側 Hex 採可編輯文字輸入框支援直接複製貼上（點擊自動全選、容錯處理前後空白／漏打 `#`／小寫／3 碼簡寫如 `#fff` 展開為 `#FFFFFF`，輸入半途保留前次有效預覽，失焦或按 Enter 若不合法自動還原上次合法值並附內嵌提示、`Esc` 還原並阻斷冒泡）。頂部列右側配置 `?` 使用說明圖示按鈕與「匯出／分享」炭黑主按鈕，點擊「匯出／分享」開啟整合彈窗（頂部為免後端 URL 配色分享一鍵複製，下方切換 `:root` / `@theme` / `Figma (W3C JSON)` / `Stitch (DESIGN.md)` 一鍵複製與下載檔案並支援 `Esc` 關閉）。
  * **右欄畫布底層**：採極淡點陣底紋（Dot Grid）托出預覽畫框，一眼區分外殼工具與受控預覽網站。
* **右欄預覽舞台（現代數位公部門語彙＋連貫迷你官網頁）**：
  * 參考現代政府網站樣式與乾淨俐落語彙，採**去大圖 Hero Banner 的連貫迷你官網頁**；畫布頂緣附中性模擬視窗識別欄（標示「示範預覽 · 虛構公部門介面（非官方網站）」與目前視口寬度），桌機寬幅與「手機 375px」統一採模擬視窗內部獨立捲動（頂部識別欄常駐不捲走）。導覽列下方直接承接 `--preview-background` 頁底導覽標頭／頁尾次文字與 `--preview-surface` 卡片（桌機 `@2xl` 雙欄並排），確保 6 色調整與 5 組 WCAG 配對皆即時有感。
  * **迷你導覽列**：左側雙行機關識別（幾何標誌＋`臺中市政府青年局`＋英文副標 `Youth Development Bureau`），右側清爽連結＋搜尋框，底緣以細分隔線與主色／輔色細條收邊。
  * **活動資訊主卡**：`--preview-surface` 卡片＋極淡陰影＋**左側 `4px` 主色實色直條**，搭配輔色圓點與淡底標籤（承載已檢核 `textPrimary` 文字）、清晰標題／內文與主次按鈕。
  * **迷你表單與狀態提示條**：表單採高對比清楚邊框與明確驗證錯誤態；成功／警告／錯誤狀態條延續「左側 `4px` 實色語意直條＋高對比語意底色與文字」，並依 `surface` 明暗自動切換淺／深底語意色階。
* **基礎圖示與預設字體**：圖示統一使用 `lucide-vue-next`（細線風格、支援 Tree-shaking）；預設字體載入 Google Fonts（`Inter`、`JetBrains Mono`、`Noto Sans TC`，使用 `display=swap`）並配置系統字體無縫降級（不影響 P2 使用者字體切換範疇）。

---

## 3. 技術架構與工程亮點

* **技術棧**：Vue 3（Composition API）+ TypeScript（Strict Mode）+ Tailwind CSS v4（`@container`）+ Pinia（`v1.0` 為純前端執行，`package.json` 保留 `@supabase/supabase-js` 供 `v2.0` 解封雲端協作使用）。
* **資料與權限設計（`v2.0` 雲端協作里程碑，原 `v0.5` 封存規格；完整 DDL 與策略見 [supabase_schema.sql](./supabase_schema.sql)）**：
  * **極簡 `rooms` 表＋外鍵＋RPC 收口**：獨立 `rooms` 表驗證房間存在性並防止平行無效房間（`rooms` 與 `create_room` 強制至少 8 碼高熵下限 `^[a-z0-9][a-z0-9-]{7,31}$`，`get_room_proposals` 採寬容檢查 `^[a-z0-9][a-z0-9-]{2,31}$`）；關閉 `rooms` 與 `theme_proposals` 對前端的跨房直接 `SELECT`（`theme_proposals` 僅允許作者讀取自己剛寫入的資料，並以 `jsonb_typeof(tokens) = 'object' and pg_column_size(tokens) <= 4096` 限制寫入型別與 4KB 上限），所有房間建立、讀房與提案查詢統一由 `create_room` 與 `get_room_proposals` 兩個 `SECURITY DEFINER` RPC 控管。
  * **提案不可覆寫快照**：僅開放新增與刪除（想調整請載入舊案微調後另存新案），防止投票後內容遭修改導致票數失真，同時免除 `UPDATE` 權限與防篡改 Trigger 複雜度。
  * **匿名登入＋RLS＋原子 RPC**：開頁自動匿名登入取得 `auth.uid()`；僅原作者可刪除自己提案（限原瀏覽器，未來如需跨裝置認人可透過 `linkIdentity` 升級綁定帳號），票數與定案旗標一律透過 `toggle_proposal_vote` 與 `set_final_proposal` 兩個 `SECURITY DEFINER` RPC 搭配 `FOR UPDATE` 行鎖（`set_final_proposal` 先鎖 `rooms` 列序列化，再鎖目標提案，徹底消除同房並發設為定案撞上 Partial Unique Index 的競態條件）原子更新。多人共用同一 IP（如會議室或工作坊）若觸發匿名登入頻率上限，可於後台調高。
  * **前端驗證與映射**：camelCase／snake_case 由 Mapper 層轉換（讀取舊資料或外部 JSON 時自動補上 `primaryTextMode ?? 'light'`）；建房產生格式固定為 `tb-<8碼>` 或 `<自訂代稱>-<6碼>`，加入房間時智慧解析純代碼或整串 `?room=` 網址參數、去除空白並轉小寫後驗證（`^[a-z0-9][a-z0-9-]{2,31}$`）；送出前檢查名稱與暱稱不可空白、色碼須為合法 Hex；顯示全面採 Vue 文字插值防 XSS。

### TypeScript 核心型別（MVP Strict Mode）

```ts
export type ViewportPreview = 'desktop' | 'mobile';
export type PrimaryTextMode = 'light' | 'dark';

export type WcagPairId =
  | 'textPrimaryOnBackground'
  | 'textPrimaryOnSurface'
  | 'textMutedOnBackground'
  | 'textMutedOnSurface'
  | 'onPrimaryOnPrimary';

export interface DesignTokenConfig {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    textPrimary: string;
    textMuted: string;
  };
  primaryTextMode: PrimaryTextMode;
  radiusPx: number;
  fontSizeBasePx: number;
}

export interface WcagCheckResult {
  pairId: WcagPairId;
  pairName: string;
  ratio: number;
  passAA: boolean;
  passAAA: boolean;
  suggestedFixHex?: string;
  suggestedPrimaryTextMode?: PrimaryTextMode;
  unfixableReason?: string;
}

export interface ThemeProposal {
  id: string;
  roomId: string;
  name: string;
  authorNickname: string;
  authorUserId: string;
  note: string;
  tokens: DesignTokenConfig;
  votes: number;
  hasVoted?: boolean;
  isFinal: boolean;
  createdAt: string;
}

export interface ToggleVoteResult {
  voted: boolean;
  votes: number;
}

export interface RoomProposalsResponse {
  roomExists: boolean;
  proposals: ThemeProposal[];
}
```

### 4 大工程亮點

| 工程亮點 | 具體實作與設計理由 |
| :--- | :--- |
| **OKLCH＋sRGB 色域收斂與聯立求解** | 零外部相依純函式實作 OKLCH 明度二分搜尋與 sRGB 色域映射，同時聯立滿足 `background`／`surface` 雙底色對比度，並於主色紅燈時漸進式揭露按鈕深淺字切換。 |
| **樂觀更新（Optimistic Update）** | 愛心投票點擊後立即切換票數與愛心狀態，若 RPC 失敗則回滾狀態並顯示錯誤提示。 |
| **骨架屏與穩健狀態回饋** | 進房載入提案時顯示卡片 Skeleton；讀取失敗提供明確錯誤提示與手動重試按鈕；新增送出鎖定按鈕防連點。 |
| **高熵房號＋RPC 收口＋鍵盤 A11y** | 關閉跨房全表 `SELECT`，以單次 `get_room_proposals` 驗證房間並載入提案與投票狀態；控制滑桿、半高抽屜、提案卡片與匯出彈窗皆支援 `Tab` / 方向鍵 / `Enter` / `Esc`。 |

---

## 4. MVP 與版本迭代里程碑（重整版本路線）

保留原工程品質標準（從 `v0.1` 即遵守 TS Strict、沿用 `src/types/tokens.ts`、預覽區 `--preview-*` 隔離與彈性切版紀律），每版專注單一核心主題且可獨立驗收。

* **v0.1 — 最小互動骨架與基礎匯出（已釋出）**：建立 Pinia Token Store（沿用 `DesignTokenConfig`）與左欄基礎控制（6 色、圓角、基準字級）；完成 4 大展示元件（含系統內建狀態語意色、`--preview-*` 局部 CSS 變數隔離、不破版切版紀律）；完成 CSS `:root` 與 Tailwind v4 `@theme`（9 個標準變數）一鍵複製匯出。
* **v0.2 — WCAG 對比度紅綠燈檢核（已釋出）**：實作 5 組核心配對對比度純函式與 Vitest 單元測試；於左欄呈現紅綠燈檢核結果（`< 4.5:1` 警示、AA、AAA）。
* **v0.3 — 預覽視角、起手色票與 RWD 抽屜（已釋出）**：補齊 3 組內建起手色票與極簡草稿復原（Undo Toast）；實作桌機（`100%`）／手機（`375px`）`@container` 容器查詢切換與小螢幕（`< lg`）半高抽屜 RWD 架構。
* **v0.4 — OKLCH 智慧一鍵修正（已釋出）**：實作零外部相依 OKLCH＋sRGB 色域收斂二分搜尋、雙底色聯立求解、主色按鈕紅燈漸進式揭露（深／淺字智慧優先級）與主色異動狀態同步防呆，並以 Vitest 覆蓋純黑／純白／高彩度黃藍等極端色邊界測試。
* **v0.4.1 — 工作台版面、歷史與互動體驗升級（已釋出）**：實作桌機雙欄獨立捲動 App Shell 與手機 `375px` 獨立裝置視口（含示範識別頂欄與零主滾軸）；放大左欄字級呼吸感並調整為 `01 色彩配置 → 02 無障礙檢核 → 03 圓角與字級`；升級基準色卡動態黑標與 `28×28` 1:1 單角 CAD 圓角放大鏡（`0px` 零抖動）；預覽舞台補齊頁面底色主／次文字、桌機 `@2xl` 雙欄網格與深色表面高對比語意適應；實作 30 步 Undo/Redo（含 `600ms` 合併與全域快捷鍵）、手機 Split Action Bar／抽屜徽章雙入口 WCAG 錨點定位，以及匯出彈窗與 Toast 層級無障礙強化。
* **v0.5 — Supabase 雲端建房與提案庫（暫時封存）**：目前保留於 `feat/v0.5-supabase-proposals` 分支，待純前端工作台定案後順延至 `v2.0` 解封。
* **v1.0 — 純前端完整發佈版（本輪 `feat/v1.0-local-polish`）**：
  * **M0｜規格與規則對齊**：更新規格書與 `AGENTS.md` 範圍守門。
  * **M1｜第 4 組深色起手色票**：新增全項通過 WCAG AA 的 `D · 墨夜` 深色起手色票，基準色卡改為 2×2 排列（`SWATCHES · 04`）。
  * **M2｜台灣 2.1 AA 無障礙檢視模擬**：右側預覽舞台加入視覺模擬濾鏡（紅綠色弱／全灰階／輕度模糊）、WCAG 1.4.4 真實文字縮放（`100%` / `150%` / `200%`）與 WCAG 1.4.12 文字間距壓力測試開關。採預設收合模擬條＋Deuteranopia 100%，保留全灰階。
  * **M3｜匯出／分享升級**：Header 主按鈕改名為「匯出／分享」；彈窗頂部整合免後端 URL 配色分享（靜態乾淨 `?t=v1....`，合法進場顯示 2.4 秒 Toast「已載入分享配色連結」、改色自動清掉舊參數、非法參數清掉並提示還原，並抽出共用剪貼簿複製工具）；下方 4 格式匯出升級為 `:root`、Tailwind v4 `@theme`、Figma（W3C DTCG JSON）、Google Stitch（`DESIGN.md`），皆支援一鍵複製與下載檔案（按鈕固定「下載檔案」）。實作拆為 **M3a**（純邏輯／格式／下載／URL 工具與單元測試）與 **M3b**（Header／彈窗／`App` 串接與元件／smoke 測試）兩階段提交。
  * **M4｜`?` 使用說明與快捷鍵面板**：全裝置單一說明與快捷鍵彈窗（支援按 `?` 開啟，首次開頁不強制彈出；彈窗設計遵循單一捲動流與鎖定底層捲動）。
  * **M5｜全站總檢、系統性修正與發佈封版（拆為 M5a＋M5b）**：
    * **M5a｜全站佈局、捲軸與 RWD／A11y 總修**（依五大第一性原理歸納收斂修復）：
      1. **單一捲軸與高度閉合**：桌機／手機預覽統一採模擬視窗內部捲軸（方案 A）；`>= lg` 補 `lg:min-h-0` 與 `lg:grid-rows-[minmax(0,1fr)]` 鎖高；左欄 `<aside>` 補 `overflow-x-hidden` 與 `scrollbar-gutter: stable` 消除捲軸跳動；`ExportCodeModal` 消除外層與 `<pre>` 雙層垂直捲軸並防 `< lg` 捲動穿透；抽屜與 `<main>` 底部留白統一採 `dvh` 並計入 `env(safe-area-inset-bottom)`。
      2. **容器驅動重排與縮放彈性**：`WcagCheckPanel` 改以容器寬度與精簡欄寬防 `lg`/320px 截斷與按鈕折行貼字；無障礙模擬視覺分段控制項與 Header 補 `flex-wrap` 防 320px／高縮放溢出；`PreviewStage`「無障礙模擬」面板在 `< lg` 改為結構化對齊——列 1（視覺｜4 等分滿寬）、列 2（文字縮放｜3 等分滿寬，左標籤與列 1 定寬切齊）、列 3 整列滿寬放置「文字間距」＋「還原」兩鈕並齊左右邊線，桌機維持單行；`@2xl` 高倍文字縮放下適度降欄防擠壓；彈窗分頁窄幅採用 `shortLabel`。
      3. **浮層空間互斥與無障礙樹一致**：`AppToast` 感知展開態抽屜（`85dvh`）與開啟中彈窗避讓重疊，修正對齊跳動並調整 `aria-live` 容器避免 `display: contents` 風險；開窗聚焦 tab 加上 `preventScroll: true`；抽屜開啟時底部觸發列設 `inert`；修正抽屜錨點平滑捲動與記憶位置競態並確保目標標題保留可見 Focus Ring。
      4. **視覺模擬作用域精準化**：父層補 `--preview-background` 底色消除 `blur(1.5px)` 深色主題四邊暈邊；WCAG 1.4.12 `2em` 段距限縮正文且不反向壓縮原本 `1.6` 行高；SVG 紅綠色弱濾鏡限定 `0 0 100% 100%`、導覽品牌區補斷字防溢出，並修正 `< lg` 頂欄尺寸標籤顯示。
      5. **行動端人體工學與功能對等**：`< md` 補回「重設」操作入口；全站工具列與彈窗操作鈕統一高度基準為 `h-9`（`36px`），實心鈕補同色 `1px` border 消除高度差（含 `WorkbenchHeader`、`PreviewStage` 頂部列、`ExportCodeModal` 分享列／Footer／右上關閉鈕、`HelpModal` Footer／關閉鈕）；`HelpModal` 於 `< md`（`< 768px`）隱藏「03 鍵盤快捷鍵速查」與標題／副標／底部鍵盤提示（「與快捷鍵」、「按 Esc 或」），實際鍵盤事件監聽照常保留；統一行動端按鈕觸控熱區與 `ColorHexInput` 防 iOS 聚焦自動放大並改善大字級 2 欄裁切。
    * **M5b｜發佈封版**：統一版本號為 `v1.0`、`index.html` 補齊 `TB` SVG favicon 與 meta description，全套品質門檻（`typecheck` / `lint` / `format:check` / `test` / `build`）通過後準備合併回 `main` 並打 `v1.0.0` tag。
* **v1.1 — 進階 Token、GSAP 動效與工作台深色主題（後續）**：擴充進階 Token（繁體中文字體切換、間距倍數、陰影強度）；導入 GSAP（含 Flip）4 大互動動效並於桌機版 `?` 說明彈窗內附 4 步聚光燈互動導覽；推出完整工作台深色主題（外殼與畫布底襯整合）。
* **v1.2 — 多版型情境預覽（後續）**：依版面結構與資訊密度打造「觀光市集與活動票券」、「專題專欄與市政誌」多版型情境預覽（對應版面＋情境假字＋自訂品牌名稱）。
* **v2.0 — 雲端協作完整版（後續，解封原 `v0.5`）**：執行 [supabase_schema.sql](./supabase_schema.sql) 並啟用 Anonymous Sign-Ins，解封雲端建房、提案庫、雙向投票（`toggle_proposal_vote` 樂觀更新與回滾）、唯一定案（`set_final_proposal`）與 `LocalStorage` 最近造訪的 3 個房間快捷入口。

---

## 5. 後續擴充清單（`v1.1` / `v1.2` / `v2.0` 與 P2 Backlog）

### `v1.1` 質感與進階表現

* **進階 Token（預設折疊面板）**：4 種繁體中文免費字體（系統預設黑體、`Inter` + `Noto Sans TC`、`Noto Serif TC`、`Huninn` 粉圓體）、間距倍數（`compact` / `comfortable` / `spacious`）、陰影強度（`flat` / `soft` / `elevated`）。
* **GSAP（含 Flip）4 大招牌互動動效與桌機互動導覽**：在保留連續調色／滑桿 0 延遲直出且全站尊重 `prefers-reduced-motion` 的前提下，專注於離散狀態轉場與視線導引：(1) 桌機 ↔ 手機 `375px` 視角切換卡片 Flip 平滑重排、(2) WCAG 一鍵修正後的對比度數值滾動＋紅綠燈切換與色格導引高亮、(3) 未來 `v2.0` 提案庫「設為唯一定案」Flip 置頂重排＋愛心投票微彈性回饋、(4) 半高抽屜、彈窗與 Toast 的阻尼進退場；另於桌機版（`>= lg`）`?` 使用說明彈窗內提供「開始 4 步互動導覽」聚光燈引導。
* **工作台完整深色主題（外殼與畫布底襯整合）**：將工作台外殼樣式語意化並與畫布深灰底襯整合為完整深色模式切換，協助設計團隊校準深色系網站時降低純白外殼造成的「同時對比效應」干擾。

### `v1.2` 多版型情境預覽

* **多版型情境與自訂品牌名稱**：依真實資訊密度切分不同版型元件與對應情境假字（補齊「觀光市集與活動票券」、「專題專欄與市政誌」共 3 套版型），並支援自訂預覽品牌名稱。

### `v2.0` 雲端協作與房間便捷體驗

* **雲端建房、提案庫與投票定案**：解封 `feat/v0.5-supabase-proposals` 分支，完成匿名登入、建房加房、提案新增刪除、雙向愛心投票與唯一定案，並搭配 `LocalStorage` 極簡記錄最近造訪的 3 個房間快捷入口。

### P2 長期架構演進

* **多主題與跨基調混搭（雙模式工作方式）**：提供「純單套調色」或「淺色／深色／高對比多模式」可選切換（各自暫存編輯草稿，存檔記錄模式與標籤），以及獨立 `onBackground`／`onSurface` 文字色以支援「深背景＋白卡片」等跨明暗基調混搭。
