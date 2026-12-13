import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { mount } from '@vue/test-utils';
import ExportCodeModal from '@/components/export/ExportCodeModal.vue';
import { createDefaultTokens } from '@/constants/tokens';

describe('ExportCodeModal', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalExecCommand = Object.getOwnPropertyDescriptor(document, 'execCommand');
  const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
    if (originalExecCommand) {
      Object.defineProperty(document, 'execCommand', originalExecCommand);
    } else {
      Reflect.deleteProperty(document, 'execCommand');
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
  });

  it('renders all 4 export formats, updates filenames, and switches code output', async () => {
    const wrapper = mount(ExportCodeModal, {
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs).toHaveLength(4);
    expect(tabs.map((t) => t.text())).toEqual([
      ':root CSS 變數',
      'Tailwind v4 @theme',
      'Figma (W3C JSON)',
      'Stitch (DESIGN.md)',
    ]);

    expect(wrapper.get('pre code').text()).toContain(':root {');
    expect(wrapper.get('[data-testid="export-filename"]').text()).toBe('tokens.css');

    await tabs[1]!.trigger('click');
    expect(wrapper.get('pre code').text()).toContain('@theme {');
    expect(wrapper.get('[data-testid="export-filename"]').text()).toBe('theme.css');

    await tabs[2]!.trigger('click');
    expect(wrapper.get('pre code').text()).toContain('"$type": "color"');
    expect(wrapper.get('[data-testid="export-filename"]').text()).toBe('tokens.json');

    await tabs[3]!.trigger('click');
    expect(wrapper.get('pre code').text()).toContain('# Design System Specification (DESIGN.md)');
    expect(wrapper.get('[data-testid="export-filename"]').text()).toBe('DESIGN.md');
  });

  it('copies export content via clipboard API and emits copied event', async () => {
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

    const copyButton = wrapper.get('[data-testid="export-copy-btn"]');
    expect(copyButton.text()).toContain('複製內容');
    await copyButton.trigger('click');

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain(':root {');
    expect(wrapper.emitted('copied')).toEqual([['root']]);
  });

  it('renders share URL preserving room param, selects on focus/click, copies and handles failures', async () => {
    window.history.replaceState(null, '', '/?room=tb-12345678#preview');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const wrapper = mount(ExportCodeModal, {
      attachTo: document.body,
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    const shareInput = wrapper.get('[data-testid="share-url-input"]');
    const inputEl = shareInput.element as HTMLInputElement;
    expect(inputEl.hasAttribute('readonly')).toBe(true);
    expect(inputEl.value).toContain('?room=tb-12345678');
    expect(inputEl.value).toContain('t=v1.1D4ED8.0369A1.F8FAFC.FFFFFF.0F172A.475569.L.6.16');
    expect(inputEl.value).toContain('#preview');

    const selectSpy = vi.spyOn(inputEl, 'select');
    await shareInput.trigger('click');
    expect(selectSpy).toHaveBeenCalledTimes(1);

    const shareCopyBtn = wrapper.get('[data-testid="copy-share-url-btn"]');
    await shareCopyBtn.trigger('click');
    expect(writeText).toHaveBeenCalledWith(inputEl.value);
    expect(shareCopyBtn.text()).toContain('已複製連結');
    expect(wrapper.emitted('share-copied')).toEqual([[]]);

    // Switching export format keeps share copied state intact, and failure shows share error alert
    await wrapper.findAll('[role="tab"]')[2]!.trigger('click');
    expect(shareCopyBtn.text()).toContain('已複製連結');

    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
    });

    await shareCopyBtn.trigger('click');
    const alertEl = wrapper.get('[data-testid="share-copy-error"]');
    expect(alertEl.attributes('role')).toBe('alert');
    expect(alertEl.text()).toContain('手動複製');
    wrapper.unmount();
  });

  it('downloads active export file with fixed button label and shows alert if download fails', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:http://localhost/export');
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function onAnchorClick(this: HTMLAnchorElement) {
        expect(this.getAttribute('download')).toBe('tokens.json');
      });

    const wrapper = mount(ExportCodeModal, {
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    const downloadBtn = wrapper.get('[data-testid="export-download-btn"]');
    expect(downloadBtn.text()).toBe('下載檔案');

    await wrapper.findAll('[role="tab"]')[2]!.trigger('click');
    await downloadBtn.trigger('click');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted('downloaded')).toEqual([['dtcg']]);

    Object.defineProperty(URL, 'createObjectURL', {
      value: undefined,
      configurable: true,
    });
    await downloadBtn.trigger('click');
    const alertEl = wrapper.get('[data-testid="export-download-error"]');
    expect(alertEl.attributes('role')).toBe('alert');
    expect(alertEl.text()).toContain('無法觸發下載');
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
    expect(tabs[2]?.attributes('tabindex')).toBe('-1');
    expect(tabs[3]?.attributes('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(tabs[0]!.element);

    const closeIconBtn = wrapper.get('button[aria-label="關閉匯出視窗"]');
    const copyBtn = wrapper.get('[data-testid="export-copy-btn"]');

    // Forward Tab from last focusable wraps to first focusable (close icon button)
    (copyBtn.element as HTMLButtonElement).focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(document.activeElement).toBe(closeIconBtn.element);

    // Backward Shift+Tab from first focusable wraps to last focusable (copy button)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
    expect(document.activeElement).toBe(copyBtn.element);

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

  it('supports roving ArrowRight, ArrowLeft, Home, and End navigation across all 4 tabs', async () => {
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
    const dtcgTab = tabs[2]!;
    const stitchTab = tabs[3]!;

    expect(document.activeElement).toBe(rootTab.element);

    await rootTab.trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tailwindTab.element);
    expect(tailwindTab.attributes('aria-selected')).toBe('true');

    await tailwindTab.trigger('keydown', { key: 'End' });
    expect(document.activeElement).toBe(stitchTab.element);
    expect(stitchTab.attributes('aria-selected')).toBe('true');
    expect(wrapper.get('pre code').text()).toContain('Design System Specification');

    // ArrowRight wraps from last tab back to first tab
    await stitchTab.trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(rootTab.element);
    expect(rootTab.attributes('aria-selected')).toBe('true');

    // ArrowLeft wraps from first tab back to last tab
    await rootTab.trigger('keydown', { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(stitchTab.element);

    await stitchTab.trigger('keydown', { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(dtcgTab.element);
    expect(wrapper.get('pre code').text()).toContain('"$type": "color"');

    await dtcgTab.trigger('keydown', { key: 'Home' });
    expect(document.activeElement).toBe(rootTab.element);
    expect(wrapper.get('pre code').text()).toContain(':root {');

    wrapper.unmount();
  });

  it('falls back to document.execCommand("copy") when navigator.clipboard.writeText rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Clipboard blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const execCommandMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      value: execCommandMock,
      configurable: true,
    });

    const wrapper = mount(ExportCodeModal, {
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    await wrapper.get('[data-testid="export-copy-btn"]').trigger('click');

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(execCommandMock).toHaveBeenCalledWith('copy');
    expect(wrapper.emitted('copied')).toEqual([['root']]);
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

    const copyBtn = wrapper.get('[data-testid="export-copy-btn"]');
    await copyBtn.trigger('click');
    expect(copyBtn.text()).toContain('已複製');

    await tabs[1]!.trigger('click');
    expect(tabs[1]!.classes()).toContain('focus-visible:outline-white');
    expect(wrapper.get('[role="tabpanel"]').attributes('id')).toBe('export-panel-tailwind');
    expect(copyBtn.text()).toContain('複製內容');
  });

  it('shows accessible error alert when clipboard and fallback copy both fail', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
    });

    const wrapper = mount(ExportCodeModal, {
      props: {
        open: true,
        tokens: createDefaultTokens(),
      },
    });

    await wrapper.get('[data-testid="export-copy-btn"]').trigger('click');

    const alertEl = wrapper.get('[data-testid="export-copy-error"]');
    expect(alertEl.attributes('role')).toBe('alert');
    expect(alertEl.text()).toContain('手動選取');
    expect(wrapper.emitted('copied')).toBeUndefined();
  });
});
