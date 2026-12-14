import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import AdvancedTokensPanel from '@/components/controls/AdvancedTokensPanel.vue';
import { useTokenStore } from '@/stores/useTokenStore';

describe('AdvancedTokensPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders style and surface controls expanded by default with click and keyboard support', async () => {
    const store = useTokenStore();
    const wrapper = mount(AdvancedTokensPanel, {
      attachTo: document.body,
    });

    expect(wrapper.find('[data-testid="advanced-tokens-toggle"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="advanced-tokens-body"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('風格與材質');
    expect(wrapper.text()).toContain('STYLE');

    const chironBtn = wrapper.get('[data-testid="advanced-font-option-chiron-goround"]');
    await chironBtn.trigger('click');
    expect(store.tokens.fontFamily).toBe('chiron-goround');
    expect(chironBtn.attributes('aria-checked')).toBe('true');

    const compactBtn = wrapper.get('[data-testid="advanced-spacing-option-compact"]');
    await compactBtn.trigger('click');
    expect(store.tokens.spacingDensity).toBe('compact');

    const softShadowBtn = wrapper.get('[data-testid="advanced-shadow-option-soft"]');
    await softShadowBtn.trigger('keydown', { key: 'ArrowRight' });
    expect(store.tokens.shadowElevation).toBe('elevated');

    wrapper.unmount();
  });

  it('shows surface separation warning when background and surface lack boundary and resolves via flat switch', async () => {
    const store = useTokenStore();
    store.setColor('background', '#FFFFFF');
    store.setColor('surface', '#FFFFFF');

    const wrapper = mount(AdvancedTokensPanel, {
      attachTo: document.body,
    });

    const warning = wrapper.get('[data-testid="surface-separation-warning"]');
    expect(warning.text()).toContain('邊界區隔較弱');

    await wrapper.get('[data-testid="surface-separation-fix-btn"]').trigger('click');
    expect(store.tokens.shadowElevation).toBe('flat');
    expect(wrapper.find('[data-testid="surface-separation-warning"]').exists()).toBe(false);

    wrapper.unmount();
  });
});
