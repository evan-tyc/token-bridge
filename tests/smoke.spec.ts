import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import App from '@/App.vue';
import { useTokenStore } from '@/stores/useTokenStore';

describe('App', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders v0.4 workbench sections, swatches, segmented font size, WCAG summary, and 4 preview components', async () => {
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    const text = wrapper.text();
    expect(text).toContain('TokenBridge 設計對齊工作台');
    expect(text).toContain('v0.4');
    expect(text).toContain('匯出程式碼');
    expect(text).toContain('基準色卡');
    expect(text).toContain('群青');
    expect(text).toContain('赤陶');
    expect(text).toContain('松綠');
    expect(wrapper.get('[data-testid="preset-swatch-ultramarine"]').text()).toContain('A');
    expect(wrapper.get('[data-testid="preset-swatch-terracotta"]').text()).toContain('B');
    expect(wrapper.get('[data-testid="preset-swatch-pine"]').text()).toContain('C');
    expect(wrapper.get('[data-testid="radius-cad-arc"]').attributes('d')).toBe(
      'M 2 26 L 2 8 A 6 6 0 0 1 8 2 L 26 2',
    );
    await wrapper.get('#token-radius-px').setValue('24');
    expect(wrapper.get('[data-testid="radius-cad-arc"]').attributes('d')).toBe(
      'M 2 26 L 2 26 A 24 24 0 0 1 26 2 L 26 2',
    );
    await wrapper.get('#token-radius-px').setValue('6');
    expect(text).toContain('01');
    expect(text).toContain('色彩配置');
    expect(text).toContain('02');
    expect(text).toContain('圓角與字級');
    expect(text).toContain('03');
    expect(text).toContain('無障礙檢核');
    expect(text).toContain('5/5 通過');

    expect(wrapper.findAll('[role="radio"][aria-label$="px"]')).toHaveLength(5);

    expect(text).toContain('臺中市政府青年局');
    expect(text).toContain('2026 臺中青年創業孵化計畫徵件開跑');
    expect(text).toContain('申請聯絡信箱');
    expect(text).toContain('申請資料已送出，案件編號 #TC-20260412。');
  });

  it('applies starter swatch with Undo Toast and restores previous draft on undo click', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');

    const toast = wrapper.get('[role="status"]');
    expect(toast.text()).toContain('已套用「B · 赤陶」起手色票');
    const undoBtn = wrapper.get('[data-testid="toast-action-button"]');
    expect(undoBtn.text()).toContain('復原');

    const frame = wrapper.get('[data-testid="preview-viewport-frame"]');
    expect(frame.attributes('style')).toContain('--preview-primary: #C2410C');

    await undoBtn.trigger('click');
    expect(wrapper.get('[role="status"]').text()).toContain('已復原先前草稿');
    expect(frame.attributes('style')).toContain('--preview-primary: #1D4ED8');
  });

  it('opens mobile half-height drawer from bottom bar, syncs fail count, and closes on Escape returning focus', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });

    const trigger = wrapper.get('[data-testid="mobile-drawer-trigger"]');
    expect(wrapper.get('[data-testid="mobile-wcag-badge"]').text()).toBe('5/5 通過');

    await trigger.trigger('click');
    await wrapper.vm.$nextTick();

    const drawer = wrapper.get('[data-testid="mobile-control-drawer"]');
    expect(drawer.text()).toContain('基準色卡');

    // Change primary color to yellow inside drawer to trigger 1 WCAG failure
    const drawerPrimaryInput = wrapper.get('#mobile-drawer-token-color-primary-hex');
    await drawerPrimaryInput.setValue('#FACC15');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[data-testid="mobile-wcag-badge"]').text()).toBe('1 項未通過');
    expect(wrapper.get('[data-testid="drawer-badge"]').text()).toBe('1 項未通過');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    wrapper.unmount();
  });

  it('opens export modal from header, copies code with toast feedback, and closes on Escape', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    const openBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('匯出程式碼'));
    expect(openBtn).toBeDefined();
    await openBtn!.trigger('click');

    expect(wrapper.find('[role="dialog"]').exists()).toBe(true);

    const copyBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('複製程式碼'));
    expect(copyBtn).toBeDefined();
    await copyBtn!.trigger('click');

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[role="status"]').text()).toContain('已複製 :root CSS 變數 程式碼');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('fixes #FACC15 primary via primaryTextMode and fixes #CBD5E1 textMuted with Undo Toast recovery', async () => {
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    // All passing initially -> no fix buttons rendered
    expect(wrapper.find('[data-testid="wcag-fix-primary-mode-btn"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="wcag-fix-color-btn"]').exists()).toBe(false);

    // 1. Set primary to #FACC15 -> reveals primary text switch + secondary color adjustment
    const primaryInput = wrapper.get('#token-color-primary-hex');
    await primaryInput.setValue('#FACC15');
    await wrapper.vm.$nextTick();

    const modeBtn = wrapper.get('[data-testid="wcag-fix-primary-mode-btn"]');
    expect(modeBtn.text()).toContain('按鈕改為深字');
    await modeBtn.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('5/5 通過');
    expect(wrapper.get('[data-testid="preview-viewport-frame"]').attributes('style')).toContain(
      '--preview-on-primary: #0F172A',
    );
    expect(wrapper.get('[role="status"]').text()).toContain('已將按鈕改為深字');

    // Undo restores light mode and 4/5 fail state
    await wrapper.get('[data-testid="toast-action-button"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('4/5 通過');
    expect(wrapper.get('[data-testid="preview-viewport-frame"]').attributes('style')).toContain(
      '--preview-on-primary: #FFFFFF',
    );

    // 2. Restore primary, then set textMuted to #CBD5E1 -> one-click dual-background fix
    await primaryInput.setValue('#1D4ED8');
    const mutedInput = wrapper.get('#token-color-textMuted-hex');
    await mutedInput.setValue('#CBD5E1');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('3/5 通過');
    await wrapper.get('[data-testid="wcag-fix-color-btn"]').trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('5/5 通過');
    expect(wrapper.get('[role="status"]').text()).toContain('已將次文字改為');

    await wrapper.get('[data-testid="toast-action-button"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('3/5 通過');
  });

  it('keeps Undo toast persistent across drawer close and auto-clears only on dismiss or manual edit', async () => {
    vi.useFakeTimers();
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    // Open mobile drawer, trigger #FACC15 fix, and close drawer -> Undo toast persists
    await wrapper.get('[data-testid="mobile-drawer-trigger"]').trigger('click');
    await wrapper.vm.$nextTick();
    await wrapper.get('#mobile-drawer-token-color-primary-hex').setValue('#FACC15');
    await wrapper.vm.$nextTick();

    await wrapper
      .get('[data-testid="mobile-control-drawer"] [data-testid="wcag-fix-primary-mode-btn"]')
      .trigger('click');
    await wrapper.vm.$nextTick();

    await wrapper.get('[data-testid="drawer-close-button"]').trigger('click');
    await wrapper.vm.$nextTick();

    vi.advanceTimersByTime(10_000);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-dismiss-button"]').exists()).toBe(true);

    // Clicking × dismisses toast and clears undo
    await wrapper.get('[data-testid="toast-dismiss-button"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    // Apply preset -> Undo toast persists, then manual token edit auto-dismisses it
    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);

    await wrapper.get('[role="radio"][aria-label="18 px"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    // Pure notification ("已復原先前草稿") auto-dismisses after 2.4s without close button
    await wrapper.get('[data-testid="preset-swatch-pine"]').trigger('click');
    await wrapper.vm.$nextTick();
    await wrapper.get('[data-testid="toast-action-button"]').trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[role="status"]').text()).toContain('已復原先前草稿');
    expect(wrapper.find('[data-testid="toast-dismiss-button"]').exists()).toBe(false);

    vi.advanceTimersByTime(2_500);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });

  it('clears pending undo snapshot when export copy notice overwrites undo toast', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.canUndo).toBe(true);

    const openBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('匯出程式碼'));
    await openBtn!.trigger('click');
    await wrapper.vm.$nextTick();

    const copyBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('複製程式碼'));
    await copyBtn!.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[role="status"]').text()).toContain('已複製 :root CSS 變數 程式碼');
    expect(tokenStore.canUndo).toBe(false);

    vi.advanceTimersByTime(2_500);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(tokenStore.canUndo).toBe(false);
  });

  it('isolates dismissible notice toast from undo snapshot and manual token edits', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.canUndo).toBe(true);

    // Simulate a dismissible notice toast (kind: 'notice') while undo snapshot exists
    const appVm = wrapper.vm as unknown as {
      showToast: (
        message: string,
        options?: {
          kind?: 'undo' | 'notice';
          dismissible?: boolean;
          persistent?: boolean;
        },
      ) => void;
    };
    appVm.showToast('模擬可關閉通知', {
      kind: 'notice',
      dismissible: true,
      persistent: true,
    });
    await wrapper.vm.$nextTick();

    // Note: showToast('notice') above cleared the previous undo toast's snapshot; re-establish a pending snapshot directly
    tokenStore.applyPreset('pine');
    expect(tokenStore.canUndo).toBe(true);

    // Dismissing a notice toast must NOT clear the pending undo snapshot
    await wrapper.get('[data-testid="toast-dismiss-button"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(tokenStore.canUndo).toBe(true);

    // Re-show dismissible notice toast, then perform a manual edit -> notice toast must stay open
    appVm.showToast('模擬可關閉通知', {
      kind: 'notice',
      dismissible: true,
      persistent: true,
    });
    await wrapper.vm.$nextTick();

    await wrapper.get('[role="radio"][aria-label="18 px"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.canUndo).toBe(false);
    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(wrapper.get('[role="status"]').text()).toContain('模擬可關閉通知');
  });

  it('keeps mobile drawer open when Escape closes ExportCodeModal on top of it', async () => {
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    await wrapper.get('[data-testid="mobile-drawer-trigger"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(true);

    const openExportBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('匯出程式碼'));
    await openExportBtn!.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('#export-modal-title').exists()).toBe(true);

    // First Escape closes ExportCodeModal only (hasOpenModal suppresses drawer Escape)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('#export-modal-title').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(true);

    // Second Escape closes MobileControlDrawer
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('handles chained applyPreset -> applyWcagColorFix -> Undo restoring post-preset color', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    // 1. Apply preset B · 赤陶 (primary: #C2410C)
    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');

    // 2. Manually tweak textMuted to failing #CBD5E1 (clears preset undo snapshot)
    const mutedInput = wrapper.get('#token-color-textMuted-hex');
    await mutedInput.setValue('#CBD5E1');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('3/5 通過');

    // 3. Apply WCAG color fix, then Undo -> must restore post-preset draft (#CBD5E1 + #C2410C), not initial preset A
    await wrapper.get('[data-testid="wcag-fix-color-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('5/5 通過');

    await wrapper.get('[data-testid="toast-action-button"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');
    expect(tokenStore.tokens.colors.textMuted).toBe('#CBD5E1');
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('3/5 通過');
  });

  it('resolves dual-background conflict via UI card and restores full pre-fix state on Undo', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    await wrapper.get('#token-color-background-hex').setValue('#0001F7');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="wcag-dual-bg-conflict"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="wcag-unfixable-btn"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('3/5 通過');

    await wrapper.get('[data-testid="wcag-dual-bg-option-dark"]').trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="wcag-dual-bg-conflict"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('5/5 通過');
    expect(wrapper.get('[role="status"]').text()).toContain('已統一深底：更新卡片底色與主／次文字');

    await wrapper.get('[data-testid="toast-action-button"]').trigger('click');
    await wrapper.vm.$nextTick();

    expect(tokenStore.tokens.colors.background).toBe('#0001F7');
    expect(tokenStore.tokens.colors.surface).toBe('#FFFFFF');
    expect(tokenStore.tokens.colors.textPrimary).toBe('#0F172A');
    expect(tokenStore.tokens.colors.textMuted).toBe('#475569');
    expect(wrapper.find('[data-testid="wcag-dual-bg-conflict"]').exists()).toBe(true);
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('3/5 通過');
  });

  it('supports header reset, header undo, Ctrl+Z shortcut, and hides background Undo toast when export modal is open', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    const headerReset = wrapper.get('[data-testid="header-reset-btn"]');
    const headerUndo = wrapper.get('[data-testid="header-undo-btn"]');
    expect(headerReset.attributes('disabled')).toBeDefined();
    expect(headerUndo.attributes('disabled')).toBeDefined();

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');
    expect(headerReset.attributes('disabled')).toBeUndefined();
    expect(headerUndo.attributes('disabled')).toBeUndefined();

    // Opening export modal hides background Undo toast from overlaying modal
    const openExportBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('匯出程式碼'));
    await openExportBtn!.trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    // Close modal -> Undo toast reappears, and Ctrl+Z triggers undo when focus is not in an input
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.colors.primary).toBe('#1D4ED8');

    // Apply terracotta again then reset via header reset button (also undoable)
    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await headerReset.trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.colors.primary).toBe('#1D4ED8');
    expect(headerUndo.attributes('disabled')).toBeUndefined();

    await headerUndo.trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');
    wrapper.unmount();
  });
});
