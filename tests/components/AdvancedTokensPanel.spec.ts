import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import AdvancedTokensPanel from '@/components/controls/AdvancedTokensPanel.vue';
import { useTokenStore } from '@/stores/useTokenStore';

describe('AdvancedTokensPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('starts collapsed with summary and expands to allow selecting font, spacing, and shadow with keyboard support', async () => {
    const store = useTokenStore();
    const wrapper = mount(AdvancedTokensPanel, {
      attachTo: document.body,
    });

    const toggle = wrapper.get('[data-testid="advanced-tokens-toggle"]');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(wrapper.find('[data-testid="advanced-tokens-body"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="advanced-tokens-summary"]').text()).toContain(
      '思源黑體 · 標準 · 柔和',
    );

    await toggle.trigger('click');
    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(wrapper.find('[data-testid="advanced-tokens-body"]').exists()).toBe(true);

    const huninnBtn = wrapper.get('[data-testid="advanced-font-option-huninn"]');
    await huninnBtn.trigger('click');
    expect(store.tokens.fontFamily).toBe('huninn');
    expect(huninnBtn.attributes('aria-checked')).toBe('true');

    const compactBtn = wrapper.get('[data-testid="advanced-spacing-option-compact"]');
    await compactBtn.trigger('click');
    expect(store.tokens.spacingDensity).toBe('compact');

    const softShadowBtn = wrapper.get('[data-testid="advanced-shadow-option-soft"]');
    await softShadowBtn.trigger('keydown', { key: 'ArrowRight' });
    expect(store.tokens.shadowElevation).toBe('elevated');

    await toggle.trigger('click');
    expect(wrapper.get('[data-testid="advanced-tokens-summary"]').text()).toContain(
      '粉圓體 · 緊湊 · 立體',
    );
    wrapper.unmount();
  });
});
