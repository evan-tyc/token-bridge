import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import PreviewStage from '@/components/preview/PreviewStage.vue';
import { useTokenStore } from '@/stores/useTokenStore';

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

  it('renders collapsible a11y simulation toggle by default with SVG filter in DOM and expands on click', async () => {
    const wrapper = mount(PreviewStage, {
      global: {
        plugins: [createPinia()],
      },
    });

    const toggleBtn = wrapper.get('[data-testid="a11y-sim-toggle"]');
    expect(toggleBtn.attributes('aria-expanded')).toBe('false');
    expect(toggleBtn.attributes('aria-controls')).toBe('preview-a11y-sim-panel');
    expect(wrapper.find('[data-testid="a11y-sim-panel"]').exists()).toBe(false);
    expect(wrapper.find('#preview-sim-deuteranopia').exists()).toBe(true);

    await toggleBtn.trigger('click');
    expect(toggleBtn.attributes('aria-expanded')).toBe('true');
    expect(wrapper.find('[data-testid="a11y-sim-panel"]').exists()).toBe(true);
  });

  it('applies vision filters only to preview-simulation-surface without blurring chrome or frame', async () => {
    const wrapper = mount(PreviewStage, {
      global: {
        plugins: [createPinia()],
      },
    });

    await wrapper.get('[data-testid="a11y-sim-toggle"]').trigger('click');

    const surface = wrapper.get('[data-testid="preview-simulation-surface"]');
    const frame = wrapper.get('[data-testid="preview-viewport-frame"]');
    const demoChrome = wrapper.get('[data-testid="preview-demo-chrome"]');

    await wrapper.get('[data-testid="a11y-vision-option-deuteranopia"]').trigger('click');
    expect(surface.attributes('style')).toContain('preview-sim-deuteranopia');

    await wrapper.get('[data-testid="a11y-vision-option-grayscale"]').trigger('click');
    expect(surface.attributes('style')).toContain('grayscale(100%)');

    await wrapper.get('[data-testid="a11y-vision-option-blur"]').trigger('click');
    expect(surface.attributes('style')).toContain('blur(1.5px)');

    expect(demoChrome.attributes('style') ?? '').not.toContain('filter');
    expect(frame.attributes('style') ?? '').not.toContain('filter');
  });

  it('supports arrow-key navigation across vision filter radio options', async () => {
    const wrapper = mount(PreviewStage, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    await wrapper.get('[data-testid="a11y-sim-toggle"]').trigger('click');

    const noneBtn = wrapper.get('[data-testid="a11y-vision-option-none"]');
    expect(noneBtn.element.parentElement?.className).toContain('auto-cols-[1fr]');
    const deuteranopiaBtn = wrapper.get('[data-testid="a11y-vision-option-deuteranopia"]');
    await noneBtn.trigger('keydown', { key: 'ArrowRight' });

    expect(deuteranopiaBtn.attributes('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(deuteranopiaBtn.element);

    wrapper.unmount();
  });

  it('computes real zoomed font size without polluting token store or undo history', async () => {
    const pinia = createPinia();
    const wrapper = mount(PreviewStage, {
      global: {
        plugins: [pinia],
      },
    });
    const store = useTokenStore(pinia);

    await wrapper.get('[data-testid="a11y-sim-toggle"]').trigger('click');

    const surface = wrapper.get('[data-testid="preview-simulation-surface"]');
    const frame = wrapper.get('[data-testid="preview-viewport-frame"]');
    expect(surface.attributes('style')).toContain('font-size: 16px');

    await wrapper.get('[data-testid="a11y-vision-option-grayscale"]').trigger('click');
    await wrapper.get('[data-testid="a11y-zoom-option-200"]').trigger('click');
    await wrapper.get('[data-testid="a11y-spacing-toggle"]').trigger('click');

    expect(surface.attributes('style')).toContain('font-size: 32px');
    expect(store.canUndo).toBe(false);
    expect(store.historyRevision).toBe(0);
    expect(store.isDefaultTokens).toBe(true);

    store.setFontSizeBasePx(18);
    await wrapper.vm.$nextTick();

    expect(surface.attributes('style')).toContain('font-size: 36px');
    expect(frame.attributes('style')).toContain('--preview-text-base: 18px');
  });

  it('toggles WCAG 1.4.12 text spacing stress class on surface', async () => {
    const wrapper = mount(PreviewStage, {
      global: {
        plugins: [createPinia()],
      },
    });

    await wrapper.get('[data-testid="a11y-sim-toggle"]').trigger('click');
    const spacingBtn = wrapper.get('[data-testid="a11y-spacing-toggle"]');
    const surface = wrapper.get('[data-testid="preview-simulation-surface"]');

    expect(spacingBtn.attributes('aria-pressed')).toBe('false');
    expect(surface.classes()).not.toContain('preview-text-spacing-stress');

    await spacingBtn.trigger('click');
    expect(spacingBtn.attributes('aria-pressed')).toBe('true');
    expect(surface.classes()).toContain('preview-text-spacing-stress');
  });

  it('tracks active count badge across collapse, resets all simulations, and closes on Escape returning focus', async () => {
    const wrapper = mount(PreviewStage, {
      attachTo: document.body,
      global: {
        plugins: [createPinia()],
      },
    });

    const toggleBtn = wrapper.get('[data-testid="a11y-sim-toggle"]');
    await toggleBtn.trigger('click');

    const resetBtn = wrapper.get('[data-testid="a11y-sim-reset"]');
    expect(resetBtn.attributes('disabled')).toBeDefined();

    await wrapper.get('[data-testid="a11y-vision-option-grayscale"]').trigger('click');
    await wrapper.get('[data-testid="a11y-zoom-option-200"]').trigger('click');
    await wrapper.get('[data-testid="a11y-spacing-toggle"]').trigger('click');

    expect(wrapper.get('[data-testid="a11y-sim-active-count"]').text()).toBe('3');
    expect(resetBtn.attributes('disabled')).toBeUndefined();

    // Collapse keeps active count badge and active simulations
    await toggleBtn.trigger('click');
    expect(wrapper.find('[data-testid="a11y-sim-panel"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="a11y-sim-active-count"]').text()).toBe('3');

    // Re-open and reset -> clears badge and simulation styles while keeping panel open
    await toggleBtn.trigger('click');
    await wrapper.get('[data-testid="a11y-sim-reset"]').trigger('click');

    expect(wrapper.find('[data-testid="a11y-sim-active-count"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="a11y-sim-panel"]').exists()).toBe(true);
    const surface = wrapper.get('[data-testid="preview-simulation-surface"]');
    expect(surface.attributes('style')).toContain('filter: none');
    expect(surface.attributes('style')).toContain('font-size: 16px');
    expect(surface.classes()).not.toContain('preview-text-spacing-stress');

    // Escape inside panel closes it and returns focus to toggle button
    await wrapper.get('[data-testid="a11y-spacing-toggle"]').trigger('keydown', { key: 'Escape' });
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="a11y-sim-panel"]').exists()).toBe(false);
    expect(document.activeElement).toBe(toggleBtn.element);

    wrapper.unmount();
  });
});
