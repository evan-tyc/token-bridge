import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import PreviewStage from '@/components/preview/PreviewStage.vue';

describe('PreviewStage', () => {
  it('defaults to desktop viewport with @container wrapper and narrow-screen hint', () => {
    const wrapper = mount(PreviewStage, {
      global: {
        plugins: [createPinia()],
      },
    });

    const frame = wrapper.get('[data-testid="preview-viewport-frame"]');
    expect(frame.attributes('data-viewport')).toBe('desktop');
    expect(frame.classes()).toContain('@container');
    expect(frame.classes()).toContain('max-w-4xl');

    const desktopBtn = wrapper.get('[data-testid="viewport-option-desktop"]');
    const mobileBtn = wrapper.get('[data-testid="viewport-option-mobile"]');
    expect(desktopBtn.text()).toBe('桌機');
    expect(mobileBtn.text()).toBe('手機');

    const demoChrome = wrapper.get('[data-testid="preview-demo-chrome"]');
    expect(demoChrome.text()).toContain('示範預覽');
    expect(demoChrome.text()).toContain('寬幅');

    expect(desktopBtn.attributes('aria-checked')).toBe('true');
    expect(mobileBtn.attributes('aria-checked')).toBe('false');
    expect(wrapper.get('[data-testid="viewport-narrow-hint"]').text()).toContain(
      '於較寬螢幕開啟可切換桌機／手機雙視角',
    );

    expect(wrapper.get('[data-testid="preview-bg-header"]').text()).toContain(
      '創業補助與線上申辦專區',
    );
    expect(wrapper.get('[data-testid="preview-bg-footer"]').text()).toContain('臺中市政府青年局');
  });

  it('switches between desktop and 375px mobile container via click and arrow keys', async () => {
    const wrapper = mount(PreviewStage, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    const desktopBtn = wrapper.get('[data-testid="viewport-option-desktop"]');
    const mobileBtn = wrapper.get('[data-testid="viewport-option-mobile"]');
    const frame = wrapper.get('[data-testid="preview-viewport-frame"]');

    await mobileBtn.trigger('click');
    expect(frame.attributes('data-viewport')).toBe('mobile');
    expect(frame.classes()).toContain('lg:max-w-[375px]');
    expect(wrapper.get('[data-testid="preview-demo-chrome"]').text()).toContain('375px');
    expect(mobileBtn.attributes('aria-checked')).toBe('true');

    await mobileBtn.trigger('keydown', { key: 'ArrowLeft' });
    expect(frame.attributes('data-viewport')).toBe('desktop');
    expect(frame.classes()).toContain('max-w-4xl');
    expect(document.activeElement).toBe(desktopBtn.element);

    await desktopBtn.trigger('keydown', { key: 'ArrowRight' });
    expect(frame.attributes('data-viewport')).toBe('mobile');
    expect(document.activeElement).toBe(mobileBtn.element);

    wrapper.unmount();
  });
});
