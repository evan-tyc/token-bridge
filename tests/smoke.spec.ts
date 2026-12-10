import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import App from '@/App.vue';

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders v0.2 workbench sections, WCAG summary, and all 4 government preview components', () => {
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia()],
      },
    });

    const text = wrapper.text();
    expect(text).toContain('TokenBridge 設計對齊工作台');
    expect(text).toContain('v0.2');
    expect(text).toContain('匯出程式碼');
    expect(text).toContain('01');
    expect(text).toContain('色彩配置');
    expect(text).toContain('02');
    expect(text).toContain('圓角與字級');
    expect(text).toContain('03');
    expect(text).toContain('無障礙檢核');
    expect(text).toContain('5/5 通過');

    expect(text).toContain('臺中市政府青年局');
    expect(text).toContain('2026 臺中青年創業孵化計畫徵件開跑');
    expect(text).toContain('申請聯絡信箱');
    expect(text).toContain('申請資料已送出，案件編號 #TC-20260412。');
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
