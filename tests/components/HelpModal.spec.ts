import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, ref } from 'vue';
import { mount } from '@vue/test-utils';
import HelpModal from '@/components/common/HelpModal.vue';

describe('HelpModal', () => {
  afterEach(() => {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
  });

  it('does not render dialog or lock body scroll when open is false', () => {
    const wrapper = mount(HelpModal, {
      props: {
        open: false,
      },
    });

    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
    wrapper.unmount();
  });

  it('renders 3-step quick start, WCAG legend/auto-fix guide, and keyboard shortcuts with single scroll body', () => {
    const wrapper = mount(HelpModal, {
      props: {
        open: true,
      },
    });

    const dialog = wrapper.get('[data-testid="help-modal"]');
    expect(dialog.attributes('role')).toBe('dialog');
    expect(dialog.attributes('aria-modal')).toBe('true');
    expect(dialog.attributes('aria-labelledby')).toBe('help-modal-title');
    expect(dialog.attributes('aria-describedby')).toBe('help-modal-description');

    const body = wrapper.get('[data-testid="help-modal-body"]');
    expect(body.attributes('tabindex')).toBe('0');
    expect(body.classes()).toContain('overflow-y-auto');

    const text = dialog.text();
    expect(text).toContain('使用說明與快捷鍵');
    expect(text).toContain('3 步快速上手');
    expect(text).toContain('STEP 1');
    expect(text).toContain('STEP 2');
    expect(text).toContain('STEP 3');
    expect(text).toContain('WCAG 紅綠燈與一鍵修正');
    expect(text).toContain('>= 7.0:1');
    expect(text).toContain('>= 4.5:1');
    expect(text).toContain('< 4.5:1');
    expect(text).toContain('OKLCH 智慧調色');
    expect(text).toContain('雙底色衝突雙方案');
    expect(text).toContain('鍵盤快捷鍵速查');
    expect(text).toContain('Ctrl + Z');
    expect(text).toContain('Esc');

    wrapper.unmount();
  });

  it('hides keyboard shortcuts section and keyboard hints below md while keeping h-9 footer button and Escape listener', () => {
    const wrapper = mount(HelpModal, {
      props: {
        open: true,
      },
    });

    const title = wrapper.get('#help-modal-title');
    expect(title.get('span').classes()).toContain('hidden');
    expect(title.get('span').classes()).toContain('md:inline');
    expect(title.get('span').text()).toBe('與快捷鍵');

    const desc = wrapper.get('#help-modal-description');
    expect(desc.get('span.hidden.md\\:inline').text()).toContain('鍵盤操作速查');
    expect(desc.get('span.md\\:hidden').text()).toBe('TokenBridge 快速上手步驟與 WCAG 檢核機制。');

    const shortcutsSection = wrapper.get('[data-testid="help-shortcuts-section"]');
    expect(shortcutsSection.classes()).toContain('hidden');
    expect(shortcutsSection.classes()).toContain('md:block');

    const footerHint = wrapper.get('[data-testid="help-modal-footer-hint"]');
    expect(footerHint.get('span').classes()).toContain('hidden');
    expect(footerHint.get('span').classes()).toContain('md:inline');
    expect(footerHint.get('span').text()).toBe('按 Esc 或');

    const closeBtn = wrapper.get('[data-testid="help-modal-close-btn"]');
    expect(closeBtn.classes()).toContain('h-9');
    expect(closeBtn.classes()).toContain('border-zinc-900');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(wrapper.emitted('close')).toEqual([[]]);
    wrapper.unmount();
  });

  it('locks background scroll when open and restores on close or unmount', async () => {
    document.body.style.overflow = 'auto';
    const wrapper = mount(HelpModal, {
      props: {
        open: true,
      },
    });

    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    await wrapper.setProps({ open: false });
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('auto');

    await wrapper.setProps({ open: true });
    expect(document.body.style.overflow).toBe('hidden');

    wrapper.unmount();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('auto');
  });

  it('resets body scrollTop when reopened and traps Tab/Shift+Tab focus while restoring focus on Escape', async () => {
    const Host = defineComponent({
      components: { HelpModal },
      setup() {
        const open = ref(false);
        return { open };
      },
      template: `
        <div>
          <button data-testid="outside-btn" type="button">外部按鈕</button>
          <button data-testid="help-trigger" type="button" @click="open = true">說明</button>
          <HelpModal :open="open" @close="open = false" />
        </div>
      `,
    });

    const wrapper = mount(Host, { attachTo: document.body });
    const trigger = wrapper.get('[data-testid="help-trigger"]');
    (trigger.element as HTMLButtonElement).focus();
    await trigger.trigger('click');
    await wrapper.vm.$nextTick();

    const closeIconBtn = wrapper.get('[data-testid="help-modal-close-icon"]');
    const bodyRegion = wrapper.get('[data-testid="help-modal-body"]');
    const closeFooterBtn = wrapper.get('[data-testid="help-modal-close-btn"]');

    expect(document.activeElement).toBe(closeIconBtn.element);

    // Shift+Tab from first focusable wraps to last focusable (footer close button)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
    expect(document.activeElement).toBe(closeFooterBtn.element);

    // Tab from last focusable wraps back to first focusable (close icon button)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(document.activeElement).toBe(closeIconBtn.element);

    // Scroll body down, then close via backdrop and reopen -> scrollTop resets to 0
    (bodyRegion.element as HTMLDivElement).scrollTop = 180;
    await wrapper.get('[data-testid="help-modal-backdrop"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);

    await trigger.trigger('click');
    await wrapper.vm.$nextTick();
    expect(
      (wrapper.get('[data-testid="help-modal-body"]').element as HTMLDivElement).scrollTop,
    ).toBe(0);

    // Escape closes modal and restores focus to trigger
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="help-modal"]').exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);

    wrapper.unmount();
  });

  it('renders desktop-only start tour button before close button and emits start-tour', async () => {
    const wrapper = mount(HelpModal, {
      props: {
        open: true,
      },
    });

    const tourBtn = wrapper.get('[data-testid="help-start-tour-btn"]');
    expect(tourBtn.classes()).toContain('hidden');
    expect(tourBtn.classes()).toContain('lg:inline-flex');
    expect(tourBtn.text()).toContain('開始 4 步互動導覽');

    await tourBtn.trigger('click');
    expect(wrapper.emitted('start-tour')).toHaveLength(1);
    wrapper.unmount();
  });
});
