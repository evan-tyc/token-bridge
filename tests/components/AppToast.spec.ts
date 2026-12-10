import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import AppToast from '@/components/common/AppToast.vue';

describe('AppToast', () => {
  it('renders message without action button when actionLabel is omitted', () => {
    const wrapper = mount(AppToast, {
      props: {
        message: '已複製 :root CSS 變數 程式碼',
      },
    });

    const status = wrapper.get('[role="status"]');
    expect(status.text()).toContain('已複製 :root CSS 變數 程式碼');
    expect(wrapper.find('[data-testid="toast-action-button"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-dismiss-button"]').exists()).toBe(false);
  });

  it('renders optional action button and dismiss button when enabled', async () => {
    const wrapper = mount(AppToast, {
      props: {
        message: '已套用「B · 赤陶」起手色票',
        actionLabel: '復原',
        dismissible: true,
      },
    });

    const actionBtn = wrapper.get('[data-testid="toast-action-button"]');
    expect(actionBtn.text()).toContain('復原');

    const dismissBtn = wrapper.get('[data-testid="toast-dismiss-button"]');
    expect(dismissBtn.attributes('aria-label')).toBe('關閉提示');

    await actionBtn.trigger('click');
    expect(wrapper.emitted('action')).toHaveLength(1);

    await dismissBtn.trigger('click');
    expect(wrapper.emitted('dismiss')).toHaveLength(1);
  });
});
