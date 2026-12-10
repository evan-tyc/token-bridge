import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import App from '@/App.vue';

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders v0.3 workbench sections, swatches, segmented font size, WCAG summary, and 4 preview components', () => {
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    const text = wrapper.text();
    expect(text).toContain('TokenBridge 設計對齊工作台');
    expect(text).toContain('v0.3');
    expect(text).toContain('匯出程式碼');
    expect(text).toContain('基準色卡');
    expect(text).toContain('A · 群青');
    expect(text).toContain('B · 赤陶');
    expect(text).toContain('C · 松綠');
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
    expect(wrapper.get('[data-testid="drawer-wcag-badge"]').text()).toBe('1 項未通過');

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
});
