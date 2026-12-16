import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import App from '@/App.vue';
import { createDefaultTokens, TOKEN_PRESETS } from '@/constants/tokens';
import { useTokenStore } from '@/stores/useTokenStore';
import { WORKBENCH_THEME_STORAGE_KEY } from '@/stores/useWorkbenchThemeStore';
import { encodeTokensToShareParam } from '@/utils/shareUrl';
import { TOKEN_DRAFT_STORAGE_KEY } from '@/utils/tokenDraftStorage';

describe('App', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
  const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

  async function settleAsync(targetWrapper: {
    vm: { $nextTick: () => Promise<void> };
  }): Promise<void> {
    await vi.dynamicImportSettled();
    await targetWrapper.vm.$nextTick();
  }

  function mockDesktopMedia(isDesktop: boolean): void {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(min-width: 1024px)' ? isDesktop : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia);
    } else {
      Reflect.deleteProperty(window, 'matchMedia');
    }
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
    if (originalCreateObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
    } else {
      Reflect.deleteProperty(URL, 'createObjectURL');
    }
    if (originalRevokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
    } else {
      Reflect.deleteProperty(URL, 'revokeObjectURL');
    }
    window.history.replaceState(null, '', '/');
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.workbenchTheme;
  });

  it('renders v1.0 workbench sections, swatches, segmented font size, WCAG summary, and 4 preview components', async () => {
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    const text = wrapper.text();
    expect(text).toContain('VarBridge 設計對齊工作台');
    expect(text).toContain('v1.1');
    expect(wrapper.get('#preview-navbar-search').attributes('name')).toBe('preview-navbar-search');
    expect(wrapper.get('#preview-privacy-agree').attributes('type')).toBe('checkbox');
    expect(wrapper.get('label[for="preview-privacy-agree"]').text()).toContain(
      '我已閱讀並同意個人資料蒐集聲明',
    );
    expect(text).toContain('匯出／分享');
    expect(text).toContain('基準色卡');
    expect(text).toContain('群青');
    expect(text).toContain('赤陶');
    expect(text).toContain('松綠');
    expect(text).toContain('墨夜');
    expect(wrapper.get('[data-testid="preset-swatch-ultramarine"]').text()).toContain('A');
    expect(wrapper.get('[data-testid="preset-swatch-terracotta"]').text()).toContain('B');
    expect(wrapper.get('[data-testid="preset-swatch-pine"]').text()).toContain('C');
    expect(wrapper.get('[data-testid="preset-swatch-midnight"]').text()).toContain('D');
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

    const aside = wrapper.get('aside');
    expect(aside.classes()).toContain('lg:overflow-x-hidden');
    expect(aside.element.parentElement?.className).toContain('lg:grid-rows-[minmax(0,1fr)]');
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
    expect(wrapper.get('[role="status"]').text()).toContain('已復原');
    expect(wrapper.get('[role="status"]').text()).toContain('B · 赤陶');
    expect(frame.attributes('style')).toContain('--preview-primary: #1D4ED8');
  });

  it('opens mobile half-height drawer from bottom bar, syncs fail count, and closes on Escape returning focus', async () => {
    mockDesktopMedia(false);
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
    await settleAsync(wrapper);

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

    const openBtn = wrapper.get('[data-testid="header-export-btn"]');
    await openBtn.trigger('click');
    await settleAsync(wrapper);

    expect(wrapper.find('[role="dialog"]').exists()).toBe(true);

    const copyBtn = wrapper.get('[data-testid="export-copy-btn"]');
    await copyBtn.trigger('click');

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[role="status"]').text()).toContain('已複製 :root CSS 變數');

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

  it('auto-dismisses undo toast after 4s without clearing history, and closes stale undo toast on subsequent edits', async () => {
    vi.useFakeTimers();
    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    // 1. Apply preset -> Undo toast auto-dismisses at 4s, but history stays intact
    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-dismiss-button"]').exists()).toBe(true);

    vi.advanceTimersByTime(4_100);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(tokenStore.canUndo).toBe(true);

    // 2. Manual edit auto-dismisses stale undo toast while pushing new history entry
    await wrapper.get('[data-testid="preset-swatch-pine"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);

    await wrapper.get('[role="radio"][aria-label="18 px"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(tokenStore.canUndo).toBe(true);
    expect(tokenStore.nextUndoLabel).toBe('調整基準字級');

    // Undo twice restores pine (16px) then terracotta
    await wrapper.get('[data-testid="header-undo-btn"]').trigger('click');
    expect(tokenStore.tokens.fontSizeBasePx).toBe(16);
    await wrapper.get('[data-testid="header-undo-btn"]').trigger('click');
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');
  });

  it('preserves undo/redo history when export copy notice or dismissible notice toast appears', async () => {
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

    const openBtn = wrapper.get('[data-testid="header-export-btn"]');
    await openBtn.trigger('click');
    await settleAsync(wrapper);

    const copyBtn = wrapper.get('[data-testid="export-copy-btn"]');
    await copyBtn.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[role="status"]').text()).toContain('已複製 :root CSS 變數');
    expect(tokenStore.canUndo).toBe(true);

    vi.advanceTimersByTime(2_500);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(tokenStore.canUndo).toBe(true);
    expect(wrapper.get('[data-testid="header-undo-btn"]').attributes('disabled')).toBeUndefined();
    wrapper.unmount();
  });

  it('supports Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y on slider focus while respecting text input focus', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    const radiusSlider = wrapper.get('#token-radius-px');
    await radiusSlider.setValue('16');
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.radiusPx).toBe(16);

    // Focus range slider -> Ctrl+Z triggers workbench undo
    (radiusSlider.element as HTMLInputElement).focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.radiusPx).toBe(6);
    expect(tokenStore.canRedo).toBe(true);

    // Ctrl+Shift+Z triggers workbench redo
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }));
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.radiusPx).toBe(16);

    // Undo then redo via Ctrl+Y
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.radiusPx).toBe(6);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true }));
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.radiusPx).toBe(16);

    // Focus text hex input -> Ctrl+Z must be ignored so browser native text undo works
    const hexInput = wrapper.get('#token-color-primary-hex').element as HTMLInputElement;
    hexInput.focus();
    hexInput.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }),
    );
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.radiusPx).toBe(16);
    wrapper.unmount();
  });

  it('keeps mobile drawer open when Escape closes ExportCodeModal on top of it', async () => {
    mockDesktopMedia(false);
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    await wrapper.get('[data-testid="mobile-drawer-trigger"]').trigger('click');
    await settleAsync(wrapper);
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(true);

    const openExportBtn = wrapper.get('[data-testid="header-export-btn"]');
    await openExportBtn.trigger('click');
    await settleAsync(wrapper);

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
    const openExportBtn = wrapper.get('[data-testid="header-export-btn"]');
    await openExportBtn.trigger('click');
    await settleAsync(wrapper);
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

  it('opens mobile drawer directly at WCAG section via split bottom WCAG button and returns focus to it on Escape', async () => {
    mockDesktopMedia(false);
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    const wcagTrigger = wrapper.get('[data-testid="mobile-wcag-badge"]');
    await wcagTrigger.trigger('click');
    await settleAsync(wrapper);
    await wrapper.vm.$nextTick();

    const drawerWcagHeading = document.getElementById('mobile-drawer-section-wcag-heading');
    expect(drawerWcagHeading).toBeTruthy();
    expect(document.activeElement).toBe(drawerWcagHeading);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(false);
    expect(document.activeElement).toBe(wcagTrigger.element);
    wrapper.unmount();
  });

  it('applies dark starter swatch D · 墨夜 with dark preview semantic vars and toast feedback', async () => {
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    await wrapper.get('[data-testid="preset-swatch-midnight"]').trigger('click');

    expect(wrapper.get('[role="status"]').text()).toContain('已套用「D · 墨夜」起手色票');
    const style = wrapper.get('[data-testid="preview-viewport-frame"]').attributes('style');
    expect(style).toContain('--preview-background: #0F172A');
    expect(style).toContain('--preview-on-primary: #0F172A');
    expect(style).toContain('--preview-banner-success-bg: #052E16');
  });

  it('hydrates valid ?t= share URL without Undo history, shows 2.4s toast, and strips only t on first edit', async () => {
    vi.useFakeTimers();
    const midnight = TOKEN_PRESETS.find((preset) => preset.id === 'midnight')!;
    const sharedConfig = {
      ...createDefaultTokens(),
      colors: { ...midnight.colors },
      primaryTextMode: midnight.primaryTextMode,
      radiusPx: midnight.radiusPx,
      fontSizeBasePx: 17,
    };
    const encoded = encodeTokensToShareParam(sharedConfig);
    window.history.replaceState(null, '', `/?room=tb-12345678&t=${encoded}#preview`);

    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);
    await wrapper.vm.$nextTick();

    expect(tokenStore.tokens).toEqual(sharedConfig);
    expect(tokenStore.canUndo).toBe(false);
    expect(wrapper.get('[data-testid="header-reset-btn"]').attributes('disabled')).toBeUndefined();
    expect(wrapper.get('[role="status"]').text()).toContain('已載入分享配色連結');
    expect(window.location.search).toContain(`t=${encoded}`);

    vi.advanceTimersByTime(2_500);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    // First edit clears only t param while preserving room and hash
    await wrapper.get('#token-radius-px').setValue('14');
    await wrapper.vm.$nextTick();
    expect(window.location.search).toBe('?room=tb-12345678');
    expect(window.location.hash).toBe('#preview');
    expect(tokenStore.canUndo).toBe(true);
  });

  it('clears invalid ?t= param on mount, preserves room/hash, restores defaults, and shows notice toast', async () => {
    window.history.replaceState(null, '', '/?room=tb-12345678&t=v1.broken#preview');

    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);
    await wrapper.vm.$nextTick();

    expect(tokenStore.isDefaultTokens).toBe(true);
    expect(window.location.search).toBe('?room=tb-12345678');
    expect(window.location.hash).toBe('#preview');
    expect(wrapper.get('[role="status"]').text()).toContain(
      '分享連結格式無效或已損毀，已還原預設配色。',
    );
  });

  it('supports copying share URL and downloading DTCG JSON / Stitch DESIGN.md from ExportCodeModal without losing history', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn().mockReturnValue('blob:http://localhost/download'),
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const pinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    expect(tokenStore.canUndo).toBe(true);

    await wrapper.get('[data-testid="header-export-btn"]').trigger('click');
    await settleAsync(wrapper);

    await wrapper.get('[data-testid="copy-share-url-btn"]').trigger('click');
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain('?t=v2.C2410C.');
    expect(wrapper.get('[role="status"]').text()).toContain('已複製分享配色連結');

    const tabs = wrapper.findAll('[aria-label="選擇匯出格式"] [role="tab"]');
    await tabs[2]!.trigger('click');
    await wrapper.get('[data-testid="export-download-btn"]').trigger('click');
    expect(wrapper.get('[role="status"]').text()).toContain('已下載 tokens.json');

    await tabs[3]!.trigger('click');
    await wrapper.get('[data-testid="export-download-btn"]').trigger('click');
    expect(wrapper.get('[role="status"]').text()).toContain('已下載 DESIGN.md');
    expect(tokenStore.canUndo).toBe(true);
    wrapper.unmount();
  });

  it('does not auto-open HelpModal on initial mount, opens via header button and ? key, and respects input & modal guards', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    // 1. First load must never auto-open HelpModal
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);

    // 2. Open via header ? button and close with Escape -> returns focus to header button
    const helpBtn = wrapper.get('[data-testid="header-help-btn"]');
    (helpBtn.element as HTMLButtonElement).focus();
    await helpBtn.trigger('click');
    await settleAsync(wrapper);
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(helpBtn.element);

    // 3. Pressing ? in hex input or preview form input must NOT open HelpModal
    const hexInput = wrapper.get('#token-color-primary-hex').element as HTMLInputElement;
    hexInput.focus();
    hexInput.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);

    const previewEmailInput = wrapper.get('#preview-contact-email').element as HTMLInputElement;
    previewEmailInput.focus();
    previewEmailInput.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);

    // 4. Modifier / composing ? keydown must NOT open HelpModal
    previewEmailInput.blur();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', ctrlKey: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', altKey: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', isComposing: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);

    // 5. Pressing ? on non-text focus (slider) opens HelpModal
    const radiusSlider = wrapper.get('#token-radius-px').element as HTMLInputElement;
    radiusSlider.focus();
    radiusSlider.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(true);

    // Closing via Escape
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);

    // 6. ExportCodeModal open blocks ? shortcut
    await wrapper.get('[data-testid="header-export-btn"]').trigger('click');
    await settleAsync(wrapper);
    expect(wrapper.find('#export-modal-title').exists()).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();

    // 7. HelpModal hides background Undo Toast, blocks Ctrl+Z, and restores Undo Toast when closed
    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(true);
    expect(wrapper.find('[role="status"]').exists()).toBe(false);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    await wrapper.vm.$nextTick();
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);
    expect(wrapper.find('[role="status"]').exists()).toBe(true);

    wrapper.unmount();
  });

  it('keeps MobileControlDrawer open when Escape closes HelpModal on top of it', async () => {
    mockDesktopMedia(false);
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    await wrapper.get('[data-testid="mobile-drawer-trigger"]').trigger('click');
    await settleAsync(wrapper);
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(true);

    await wrapper.get('[data-testid="header-help-btn"]').trigger('click');
    await settleAsync(wrapper);
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(true);

    // First Escape closes HelpModal only
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(true);

    // Second Escape closes MobileControlDrawer
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('supports mobile reset inside drawer, sets inert on bottom bar while open, and avoids modal/expanded drawer overlap in AppToast', async () => {
    mockDesktopMedia(false);
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    const bottomBar = wrapper.get('[data-testid="mobile-bottom-action-bar"]');
    const liveRegion = wrapper.get('[data-testid="toast-live-region"]');
    expect(bottomBar.attributes('inert')).toBeUndefined();
    expect(liveRegion.classes()).toContain(
      'bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))]',
    );

    // Open drawer -> bottom bar becomes inert, half-height toast sits at top-16
    await wrapper.get('[data-testid="mobile-drawer-trigger"]').trigger('click');
    await settleAsync(wrapper);
    expect(bottomBar.attributes('inert')).toBeDefined();
    expect(liveRegion.classes()).toContain('top-16');
    expect(liveRegion.classes()).toContain('sm:right-5');

    // Expand drawer to 85dvh -> toast lifts to top-2
    await wrapper.get('[data-testid="drawer-toggle-expand"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(liveRegion.classes()).toContain('top-2');

    // Mobile reset button starts disabled, enables after applying preset, and resets with Undo Toast
    const mobileResetBtn = wrapper.get('[data-testid="mobile-reset-btn"]');
    expect(mobileResetBtn.attributes('disabled')).toBeDefined();
    expect(mobileResetBtn.element.parentElement?.className).toContain('md:hidden');

    await wrapper.get('#mobile-drawer-token-color-primary-hex').setValue('#C2410C');
    await wrapper.vm.$nextTick();
    expect(mobileResetBtn.attributes('disabled')).toBeUndefined();

    await mobileResetBtn.trigger('click');
    await wrapper.vm.$nextTick();
    expect(tokenStore.isDefaultTokens).toBe(true);
    expect(mobileResetBtn.attributes('disabled')).toBeDefined();
    expect(wrapper.get('[role="status"]').text()).toContain('已重設為預設色票與設定');

    // Opening modal switches toast offset to top-3/top-4
    await wrapper.get('[data-testid="header-help-btn"]').trigger('click');
    await settleAsync(wrapper);
    expect(liveRegion.classes()).toContain('top-3');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(false);
    expect(bottomBar.attributes('inert')).toBeUndefined();
    wrapper.unmount();
  });

  it('switches between controls and bookmarks tabs, saves/applies bookmarks with Undo, and auto-switches back on WCAG focus', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    await wrapper.get('[data-testid="sidebar-tab-bookmarks"]').trigger('click');
    await settleAsync(wrapper);
    expect(wrapper.find('[data-testid="bookmarks-empty-state"]').exists()).toBe(true);

    await wrapper.get('#bookmark-name-input').setValue('青藍初版');
    await wrapper.get('[data-testid="bookmark-save-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll('[data-testid="bookmark-card"]')).toHaveLength(1);
    expect(wrapper.get('[data-testid="sidebar-tab-bookmarks"]').text()).toContain('1');

    // Switch back to controls, apply terracotta, then switch to bookmarks and apply saved bookmark
    await wrapper.get('[data-testid="header-wcag-badge"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="sidebar-tab-controls"]').attributes('aria-selected')).toBe(
      'true',
    );

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');

    await wrapper.get('[data-testid="sidebar-tab-bookmarks"]').trigger('click');
    await wrapper.vm.$nextTick();
    await wrapper.get('[data-testid="bookmark-apply-btn"]').trigger('click');
    await wrapper.vm.$nextTick();

    expect(tokenStore.tokens.colors.primary).toBe('#1D4ED8');
    expect(wrapper.get('[role="status"]').text()).toContain('已套用書籤「青藍初版」');
    await wrapper.get('[data-testid="toast-action-button"]').trigger('click');
    expect(tokenStore.tokens.colors.primary).toBe('#C2410C');

    wrapper.unmount();
  });

  it('toggles workbench dark theme independently of preview tokens and Undo history', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);
    const frame = wrapper.get('[data-testid="preview-viewport-frame"]');
    const initialBg = frame.attributes('style');
    expect(initialBg).toContain('--preview-background: #F8FAFC');

    const themeBtn = wrapper.get('[data-testid="header-theme-toggle-btn"]');
    expect(themeBtn.attributes('aria-pressed')).toBe('false');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await themeBtn.trigger('click');
    await wrapper.vm.$nextTick();

    expect(themeBtn.attributes('aria-pressed')).toBe('true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(WORKBENCH_THEME_STORAGE_KEY)).toBe('dark');
    expect(tokenStore.canUndo).toBe(false);
    expect(frame.attributes('style')).toContain('--preview-background: #F8FAFC');

    await themeBtn.trigger('click');
    await wrapper.vm.$nextTick();
    expect(themeBtn.attributes('aria-pressed')).toBe('false');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem(WORKBENCH_THEME_STORAGE_KEY)).toBe('light');

    wrapper.unmount();
  });

  it('keeps header single-row on narrow screens by hiding brand text visually below sm', () => {
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    const header = wrapper.get('header');
    expect(header.classes()).not.toContain('flex-wrap');
    const title = header.get('h1');
    expect(title.classes()).toContain('sr-only');
    expect(title.classes()).toContain('sm:not-sr-only');

    wrapper.unmount();
  });

  it('runs desktop 4-step interactive tour from HelpModal, switches tabs cleanly, and restores state without mutating tokens', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    // Switch sidebar to bookmarks tab first
    await wrapper.get('[data-testid="sidebar-tab-bookmarks"]').trigger('click');
    await settleAsync(wrapper);
    expect(wrapper.find('#tabpanel-bookmarks').exists()).toBe(true);

    // Open HelpModal -> click start tour
    await wrapper.get('[data-testid="header-help-btn"]').trigger('click');
    await settleAsync(wrapper);
    await wrapper.get('[data-testid="help-start-tour-btn"]').trigger('click');
    await settleAsync(wrapper);
    await wrapper.vm.$nextTick();

    // Tour Step 1 switches left sidebar back to controls without touching tokens/history
    expect(wrapper.find('[data-testid="tour-overlay"]').exists()).toBe(true);
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 1 / 4');
    expect(wrapper.find('#tabpanel-controls').exists()).toBe(true);

    // Walk through Step 2, 3, 4 and finish
    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 2 / 4');

    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 3 / 4');

    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 4 / 4');

    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="tour-overlay"]').exists()).toBe(false);
    expect(wrapper.find('#tabpanel-bookmarks').exists()).toBe(true);
    expect(wrapper.get('[role="status"]').text()).toContain('已完成 4 步工作台導覽');
    expect(tokenStore.canUndo).toBe(false);
    expect(tokenStore.isDefaultTokens).toBe(true);

    wrapper.unmount();
  });

  it('protects pinned final bookmark, requires 2-step delete confirm, and restores deleted bookmark via 5s Toast without touching token Undo', async () => {
    const pinia = createPinia();
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    const tokenStore = useTokenStore(pinia);

    await wrapper.get('[data-testid="sidebar-tab-bookmarks"]').trigger('click');
    await settleAsync(wrapper);

    await wrapper.get('#bookmark-name-input').setValue('保護測試書籤');
    await wrapper.get('[data-testid="bookmark-save-btn"]').trigger('click');
    await wrapper.vm.$nextTick();

    // Pin -> delete button disabled
    await wrapper.get('[data-testid="bookmark-final-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="bookmark-delete-btn"]').attributes('disabled')).toBeDefined();

    // Unpin -> 2-step delete -> 5s Undo Toast -> click restore
    await wrapper.get('[data-testid="bookmark-final-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    const deleteBtn = wrapper.get('[data-testid="bookmark-delete-btn"]');
    await deleteBtn.trigger('click');
    expect(deleteBtn.attributes('data-confirming')).toBe('true');
    expect(wrapper.findAll('[data-testid="bookmark-card"]')).toHaveLength(1);

    await deleteBtn.trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll('[data-testid="bookmark-card"]')).toHaveLength(0);
    expect(wrapper.get('[role="status"]').text()).toContain('已刪除書籤「保護測試書籤」');

    await wrapper.get('[data-testid="toast-action-button"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll('[data-testid="bookmark-card"]')).toHaveLength(1);
    expect(wrapper.get('[data-testid="bookmark-card"]').text()).toContain('保護測試書籤');
    expect(wrapper.get('[role="status"]').text()).toContain('已復原書籤「保護測試書籤」');
    expect(tokenStore.canUndo).toBe(false);

    wrapper.unmount();
  });

  it('keeps desktop and mobile ControlPanelTabs outside scroll containers and mounts only active viewport panel', async () => {
    mockDesktopMedia(true);
    const desktopWrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    const aside = desktopWrapper.get('aside');
    const desktopTab = aside.get('[data-testid="sidebar-tab-controls"]').element;
    const desktopScroll = aside.get('[data-testid="desktop-aside-scroll"]').element;
    expect(desktopScroll.contains(desktopTab)).toBe(false);
    expect(desktopScroll.contains(aside.get('#tabpanel-controls').element)).toBe(true);
    expect(desktopWrapper.find('[data-testid="mobile-bottom-action-bar"]').exists()).toBe(false);
    desktopWrapper.unmount();

    mockDesktopMedia(false);
    const mobileWrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    expect(mobileWrapper.find('aside').exists()).toBe(false);
    await mobileWrapper.get('[data-testid="mobile-drawer-trigger"]').trigger('click');
    await settleAsync(mobileWrapper);

    const drawer = mobileWrapper.get('[data-testid="mobile-control-drawer"]');
    const mobileTab = drawer.get('[data-testid="mobile-drawer-tab-controls"]').element;
    const drawerScroll = drawer.element.querySelector('.overflow-y-auto') as HTMLElement;
    expect(drawerScroll).toBeTruthy();
    expect(drawerScroll.contains(mobileTab)).toBe(false);
    expect(drawerScroll.contains(drawer.get('#mobile-drawer-tabpanel-controls').element)).toBe(
      true,
    );

    mobileWrapper.unmount();
  });

  it('auto-saves draft tokens to localStorage, restores on reload, prioritizes valid share URL, and clears on reset', async () => {
    vi.useFakeTimers();
    const firstPinia = createPinia();
    const wrapper = mount(App, {
      global: {
        plugins: [firstPinia],
      },
    });

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    vi.advanceTimersByTime(450);

    const savedRaw = window.localStorage.getItem(TOKEN_DRAFT_STORAGE_KEY);
    expect(savedRaw).not.toBeNull();
    const terracotta = TOKEN_PRESETS.find((item) => item.id === 'terracotta')!;
    expect(JSON.parse(savedRaw!).colors.primary).toBe(terracotta.colors.primary);
    wrapper.unmount();

    // Valid share URL takes precedence over local draft without overwriting the saved draft
    const pine = TOKEN_PRESETS.find((item) => item.id === 'pine')!;
    const shareTokens = createDefaultTokens();
    shareTokens.colors = { ...pine.colors };
    const shareParam = encodeTokensToShareParam(shareTokens);
    window.history.replaceState(null, '', `/?t=${shareParam}`);

    const sharePinia = createPinia();
    const shareWrapper = mount(App, {
      global: {
        plugins: [sharePinia],
      },
    });
    const shareStore = useTokenStore(sharePinia);
    expect(shareStore.tokens.colors.primary).toBe(pine.colors.primary);
    expect(JSON.parse(window.localStorage.getItem(TOKEN_DRAFT_STORAGE_KEY)!).colors.primary).toBe(
      terracotta.colors.primary,
    );
    shareWrapper.unmount();

    // Without share URL, draft is restored with toast; resetting clears draft
    window.history.replaceState(null, '', '/');
    const restoredPinia = createPinia();
    const restoredWrapper = mount(App, {
      global: {
        plugins: [restoredPinia],
      },
    });
    await restoredWrapper.vm.$nextTick();
    const restoredStore = useTokenStore(restoredPinia);
    expect(restoredStore.tokens.colors.primary).toBe(terracotta.colors.primary);
    expect(restoredWrapper.get('[role="status"]').text()).toContain('已恢復上次編輯進度');

    await restoredWrapper.get('[data-testid="header-reset-btn"]').trigger('click');
    vi.advanceTimersByTime(450);
    expect(window.localStorage.getItem(TOKEN_DRAFT_STORAGE_KEY)).toBeNull();
    restoredWrapper.unmount();
  });
});
