import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import ExportCodeModal from '@/components/export/ExportCodeModal.vue';
import { createDefaultTokens } from '@/constants/tokens';

describe('ExportCodeModal', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders :root CSS by default and switches to Tailwind v4 @theme', async () => {
    const wrapper = mount(ExportCodeModal, {
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    const code = wrapper.get('pre code');
    expect(code.text()).toContain(':root {');
    expect(code.text()).toContain('--color-primary: #1D4ED8;');
    expect(code.text()).toContain('--text-base: 16px;');

    const tailwindTab = wrapper.findAll('[role="tab"]')[1];
    expect(tailwindTab).toBeDefined();
    await tailwindTab!.trigger('click');

    expect(wrapper.get('pre code').text()).toContain('@theme {');
    expect(wrapper.get('pre code').text()).toContain('--color-on-primary: #FFFFFF;');
  });

  it('copies code via clipboard API and emits copied event', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const wrapper = mount(ExportCodeModal, {
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    const copyButton = wrapper
      .findAll('button')
      .find((button) => button.text().includes('複製程式碼'));
    expect(copyButton).toBeDefined();
    await copyButton!.trigger('click');

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain(':root {');
    expect(wrapper.emitted('copied')).toEqual([['root']]);
  });

  it('emits close when Escape key is pressed while open', async () => {
    const wrapper = mount(ExportCodeModal, {
      props: {
        open: false,
        tokens: createDefaultTokens(),
      },
    });

    await wrapper.setProps({ open: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(wrapper.emitted('close')).toEqual([[]]);
    wrapper.unmount();
  });
});
