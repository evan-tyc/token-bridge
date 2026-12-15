# TokenBridge v1.1 效能重構與文件精簡體檢報告

- **檢視基線**：`feat/v1.1-advanced-tokens-motion-dark-ui`（起自 `8652512`，`v1.1.0`）
- **審查範圍**：`src/` 全域響應式追蹤、版面重排（Reflow）、演算法熱路徑與跨元件去重複，以及 `README.md`、`AGENTS.md`、`docs/` 核心文件對齊
- **參考基準**：[AGENTS.md](../AGENTS.md)、[開發規格書](./design_token_previewer_spec.md)、[v0.4_code_review.md](./v0.4_code_review.md)

> [!NOTE]
> **重構結案摘要**：程式碼面將 `src/` 從 `10,115` 行精簡至 `9,402` 行（既有 `27` 檔淨刪 `1,355` 行，抽出 `7` 個共用基礎模組淨減 `713` 行），Production JS Bundle 由 `523.50 kB`（gzip `173.02 kB`）降至 `507.76 kB`（gzip `171.82 kB`）；核心文件總非空字元由 `28,010` 降至 `11,068` 字元（`-60.5%`）。全部變更已通過 `typecheck`、`lint`、`format:check`、`build` 與 Vitest `29` 測試檔 `199` 項測試。

## 整體結論與 5 維度摘要

本輪在不改動既有功能、互動邏輯、GSAP／`motion-v` 時間軸與測試契約的前提下，移除高頻影格的 Vue VDOM 重繪與深層 Proxy 開銷、修正 2 處強制同步版面重排與 1 處無效 CSS，並解決規格文件與實作間的版本敘述矛盾：

| 審查維度 | 重構前狀態 | 重構後狀態與摘要 |
| :--- | :--- | :--- |
| 1. 響應式與重繪開銷 | 發現多處高頻追蹤 | `WcagCheckPanel`／`InteractiveTourOverlay` 高頻影格改直寫 DOM；Store 改 `shallowRef`；書籤 WCAG 以 `WeakMap` 快取 |
| 2. 版面重排與熱路徑 | 發現 2 處 Reflow＋重複計算 | 修正 `acquireBodyScrollLock` 與 `WorkbenchHeader` 讀寫順序；移除 `App.vue` render 期 `querySelector`；收斂 OKLCH 迴圈 |
| 3. 抽象收斂與訊噪比 | 彈窗／鍵盤／表單樣板重複 | 抽出 `BaseModal`、`useDialogA11y`、`SectionHeader`、`ActivePill`、`ControlPanelBody`、`rovingFocus` 與 CSS 變數化滑桿 |
| 4. 邊界條件與回歸攔截 | 實作拆解曾現雙重觸發 | `MobileControlDrawer` `isDrawerSessionOpen` 守門修正同 tick 雙 emit；修正 `motion.ts` `topLine` 無效 `inset-x:0` |
| 5. 文件與契約一致性 | `v1.0`/`v1.1` 敘述分歧、過長 | 統一 `v1.1` 13 變數與 `?t=v2` 契約、去除元描述雜訊並補強工程亮點，4 份文件合計瘦身 `60.5%` |

## 程式碼最佳化與架構重構（`src/`）

- **P1 消除 60fps 動畫期間 Vue VDOM 重繪**：
  - [WcagCheckPanel.vue](../src/components/controls/WcagCheckPanel.vue)：移除 `displayedRatios` 與 `rollingPairIds` 響應式 ref，於 `animateContrastNumber` `onUpdate` 直寫 `ratioEl.textContent` 與 class，並在停播時從 `props.results` 同步還原；模板 `getDuplicateSourcePair` 改為 `computed` `Set`（O(1) 查詢）。
  - [InteractiveTourOverlay.vue](../src/components/common/InteractiveTourOverlay.vue)：將 `spotlightRect`、`popoverPos` 改為非響應式純物件，透過 `syncDomGeometry()` 直接同步 SVG mask `rect` 屬性與聚光燈／對話框幾何樣式。
- **P2 消除深層 Proxy 追蹤與重複運算**：
  - [useTokenStore.ts](../src/stores/useTokenStore.ts) 與 [useBookmarkStore.ts](../src/stores/useBookmarkStore.ts)：`tokens`、`undoStack`、`redoStack`、`bookmarks` 改用 `shallowRef` 搭配不可變更新，並於 `sortedBookmarks` 預先解析 `Date.parse` 時間戳。
  - [LocalBookmarksPanel.vue](../src/components/controls/LocalBookmarksPanel.vue)：以模組層 `WeakMap<DesignTokenConfig, ...>` 快取各書籤 WCAG 摘要並集中於 `computed` `bookmarkRows`；[AdvancedTokensPanel.vue](../src/components/controls/AdvancedTokensPanel.vue)、[ControlPanelTabs.vue](../src/components/controls/ControlPanelTabs.vue)、[FontSizeSegmentedControl.vue](../src/components/controls/FontSizeSegmentedControl.vue)、[PreviewSimSegmentedControl.vue](../src/components/preview/PreviewSimSegmentedControl.vue)、[PreviewStage.vue](../src/components/preview/PreviewStage.vue)、[ExportCodeModal.vue](../src/components/export/ExportCodeModal.vue) 之按鈕 ref 陣列全面改為非響應式陣列。
- **P3 修正強制同步版面重排與演算法熱迴圈**：
  - [scroll.ts](../src/utils/scroll.ts)：`acquireBodyScrollLock()` 改為先讀取 `window.innerWidth - clientWidth` 與 `getComputedStyle(body).paddingRight`，再設定 `overflow = 'hidden'`。
  - [WorkbenchHeader.vue](../src/components/layout/WorkbenchHeader.vue)：`wcagFailCount` watcher 先檢查由失敗轉全通過後才讀取 `badgeEl.offsetParent`；[App.vue](../src/App.vue) 移除模板內每次 render 的 `getHelpButtonEl()` `querySelector`，改於啟動導覽時解析。
  - [oklch.ts](../src/utils/oklch.ts) 與 [wcagAutoFix.ts](../src/utils/wcagAutoFix.ts)：`gamutMapOklchToRgb` 在 28 次搜尋迴圈外預先計算 `cosH`/`sinH` 並內聯 OKLab 轉換；`solveColorForContrast`／`searchBackgroundForPolarity` 預先計算 `anchorLums` 並單次求值 `candidateLum`。
  - [motion.ts](../src/utils/motion.ts)：修正 `animatePresetStageScan` `topLine` 原本無效的 CSS `inset-x:0` 為 `left:0;right:0`。
- **P4 共用元件、工具收斂與回歸修復**：
  - 新增 [useDialogA11y.ts](../src/composables/useDialogA11y.ts)、[BaseModal.vue](../src/components/common/BaseModal.vue)、[SectionHeader.vue](../src/components/common/SectionHeader.vue)、[ActivePill.vue](../src/components/common/ActivePill.vue)、[ControlPanelBody.vue](../src/components/layout/ControlPanelBody.vue)、[rovingFocus.ts](../src/utils/rovingFocus.ts) 與 [uiClasses.ts](../src/constants/uiClasses.ts)，收斂彈窗、抽屜、控制面板、`motion.ts`、`tokenExport.ts`、`shareUrl.ts`、`tokenSanitizer.ts` 與 `style.css`（`.console-slider` CSS 變數化）。
  - **回歸修復**：[MobileControlDrawer.vue](../src/components/layout/MobileControlDrawer.vue) 拆用 `useDialogA11y` 後，`open` 與 `pendingScrollTargetId` 同 tick 變更曾導致 `scroll-target-handled` 重複發射；已加入 `isDrawerSessionOpen` 狀態守門修正。

## 文件重構與契約對齊（`README.md` / `AGENTS.md` / `docs/`）

- **[README.md](../README.md)**（`5,558` → `2,393` 字元，`-56.9%`）：移除重複進度流水帳與舊版「開發中」狀態，重整為「工程亮點」、「核心體驗」、「快速啟動」與「專案結構與路線圖」，並清除分段標題內的讀者對象標籤。
- **[design_token_previewer_spec.md](./design_token_previewer_spec.md)**（`9,220` → `4,056` 字元，`-56.0%`）：消除舊版第 2 節（`v1.0` 9 變數／`?t=v1`）與第 4 節（`v1.1` 13 變數／`?t=v2`）之內文分歧，收斂為單一現行契約。
- **[AGENTS.md](../AGENTS.md)**（`3,532` → `1,733` 字元，`-50.9%`）與 **[v0.4_code_review.md](./v0.4_code_review.md)**（`9,700` → `2,886` 字元，`-70.2%`）：去除冗詞並完整保留工程規範、雲端安全邊界、歷史修復記錄與驗證門檻。

## 驗證結果與待人工確認項目

- **自動化門檻（最終定稿後全數通過）**：`pnpm typecheck`、`pnpm lint`、`pnpm format:check`、`pnpm test`（`29` 檔 `199` 測試通過）、`pnpm build`。
- **實機建議確認（`happy-dom` 無法真實模擬）**：GSAP 視角切換與數值滾動 60fps 體感、支援瀏覽器下 `startViewTransition` 主題圓形擴散、手機動態網址列收合時抽屜 `55dvh`/`85dvh` 高度表現。
