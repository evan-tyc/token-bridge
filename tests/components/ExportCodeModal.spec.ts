import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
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

  it('traps Tab and Shift+Tab focus inside dialog (skipping tabindex="-1") and restores focus on close', async () => {
    const Host = defineComponent({
      components: { ExportCodeModal },
      setup() {
        const open = ref(false);
        const tokens = createDefaultTokens();
        return { open, tokens };
      },
      template: `
        <div>
          <button data-testid="outside-before" type="button">外部按鈕</button>
          <button data-testid="open-trigger" type="button" @click="open = true">開啟匯出</button>
          <ExportCodeModal :open="open" :tokens="tokens" @close="open = false" />
        </div>
      `,
    });

    const wrapper = mount(Host, { attachTo: document.body });
    const trigger = wrapper.get('[data-testid="open-trigger"]');
    (trigger.element as HTMLButtonElement).focus();
    await trigger.trigger('click');
    await wrapper.vm.$nextTick();

    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs[0]?.attributes('tabindex')).toBe('0');
    expect(tabs[1]?.attributes('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(tabs[0]!.element);

    const closeIconBtn = wrapper.get('button[aria-label="關閉匯出視窗"]');
    const copyBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('複製程式碼'));
    expect(copyBtn).toBeDefined();

    // Forward Tab from last focusable wraps to first focusable (close icon button)
    (copyBtn!.element as HTMLButtonElement).focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(document.activeElement).toBe(closeIconBtn.element);

    // Backward Shift+Tab from first focusable wraps to last focusable (copy button)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
    expect(document.activeElement).toBe(copyBtn!.element);

    // Escape closes modal and returns focus to trigger
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    wrapper.unmount();
  });

  it('focuses active tab and binds Escape immediately when mounted with open: true', async () => {
    const wrapper = mount(ExportCodeModal, {
      attachTo: document.body,
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    await wrapper.vm.$nextTick();
    const firstTab = wrapper.findAll('[role="tab"]')[0]!;
    expect(document.activeElement).toBe(firstTab.element);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(wrapper.emitted('close')).toEqual([[]]);
    wrapper.unmount();
  });

  it('switches export format and moves focus with ArrowRight and ArrowLeft on tabs', async () => {
    const wrapper = mount(ExportCodeModal, {
      attachTo: document.body,
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    await wrapper.vm.$nextTick();
    const tabs = wrapper.findAll('[role="tab"]');
    const rootTab = tabs[0]!;
    const tailwindTab = tabs[1]!;

    expect(document.activeElement).toBe(rootTab.element);
    await rootTab.trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tailwindTab.element);
    expect(tailwindTab.attributes('aria-selected')).toBe('true');
    expect(wrapper.get('pre code').text()).toContain('@theme {');

    await tailwindTab.trigger('keydown', { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(rootTab.element);
    expect(rootTab.attributes('aria-selected')).toBe('true');
    expect(wrapper.get('pre code').text()).toContain(':root {');
    wrapper.unmount();
  });

  it('falls back to document.execCommand("copy") when navigator.clipboard.writeText rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Clipboard blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const originalExecCommand = document.execCommand;
    const execCommandMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      value: execCommandMock,
      configurable: true,
    });

    try {
      const wrapper = mount(ExportCodeModal, {
        props: {
          open: true,
          tokens: createDefaultTokens(),
        },
      });

      const copyButton = wrapper
        .findAll('button')
        .find((button) => button.text().includes('複製程式碼'));
      await copyButton!.trigger('click');

      expect(writeText).toHaveBeenCalledTimes(1);
      expect(execCommandMock).toHaveBeenCalledWith('copy');
      expect(wrapper.emitted('copied')).toEqual([['root']]);
    } finally {
      Object.defineProperty(document, 'execCommand', {
        value: originalExecCommand,
        configurable: true,
      });
    }
  });

  it('links tabpanel via aria-controls/aria-labelledby, keeps active tab outline visible, and resets copied state on tab switch', async () => {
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

    const tabs = wrapper.findAll('[role="tab"]');
    const panel = wrapper.get('[role="tabpanel"]');
    expect(tabs[0]!.classes()).toContain('focus-visible:outline-white');
    expect(tabs[0]!.attributes('aria-controls')).toBe('export-panel-root');
    expect(panel.attributes('id')).toBe('export-panel-root');
    expect(panel.attributes('aria-labelledby')).toBe('export-tab-root');
    expect(panel.attributes('tabindex')).toBe('0');

    const copyBtn = wrapper
      .findAll('button')
      .find((button) => button.text().includes('複製程式碼'));
    await copyBtn!.trigger('click');
    expect(copyBtn!.text()).toContain('已複製');

    await tabs[1]!.trigger('click');
    expect(tabs[1]!.classes()).toContain('focus-visible:outline-white');
    expect(wrapper.get('[role="tabpanel"]').attributes('id')).toBe('export-panel-tailwind');
    expect(copyBtn!.text()).toContain('複製程式碼');
  });

  it('shows accessible error alert when clipboard and fallback copy both fail', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    const originalExecCommand = document.execCommand;
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
    });

    try {
      const wrapper = mount(ExportCodeModal, {
        props: {
          open: true,
          tokens: createDefaultTokens(),
        },
      });

      const copyBtn = wrapper
        .findAll('button')
        .find((button) => button.text().includes('複製程式碼'));
      await copyBtn!.trigger('click');

      const alertEl = wrapper.get('[data-testid="export-copy-error"]');
      expect(alertEl.attributes('role')).toBe('alert');
      expect(alertEl.text()).toContain('手動選取');
      expect(wrapper.emitted('copied')).toBeUndefined();
    } finally {
      Object.defineProperty(document, 'execCommand', {
        value: originalExecCommand,
        configurable: true,
      });
    }
  });
});
