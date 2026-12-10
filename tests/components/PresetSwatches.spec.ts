import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import PresetSwatches from '@/components/controls/PresetSwatches.vue';
import { TOKEN_PRESETS } from '@/constants/tokens';

describe('PresetSwatches', () => {
  it('renders 基準色卡 header, SWATCHES · 03 tag, and 3 starter preset buttons', () => {
    const wrapper = mount(PresetSwatches, {
      props: {
        presets: TOKEN_PRESETS,
        activePresetId: 'ultramarine',
      },
    });

    expect(wrapper.text()).toContain('基準色卡');
    expect(wrapper.text()).toContain('SWATCHES · 03');
    expect(wrapper.text()).toContain('A · 群青');
    expect(wrapper.text()).toContain('B · 赤陶');
    expect(wrapper.text()).toContain('C · 松綠');

    const aBtn = wrapper.get('[data-testid="preset-swatch-ultramarine"]');
    const bBtn = wrapper.get('[data-testid="preset-swatch-terracotta"]');
    const cBtn = wrapper.get('[data-testid="preset-swatch-pine"]');

    expect(aBtn.attributes('aria-pressed')).toBe('true');
    expect(aBtn.classes()).toContain('bg-zinc-900');
    expect(bBtn.attributes('aria-pressed')).toBe('false');
    expect(cBtn.attributes('aria-pressed')).toBe('false');
  });

  it('emits selected presetId when a swatch button is clicked', async () => {
    const wrapper = mount(PresetSwatches, {
      props: {
        presets: TOKEN_PRESETS,
        activePresetId: null,
      },
    });

    await wrapper.get('[data-testid="preset-swatch-terracotta"]').trigger('click');
    await wrapper.get('[data-testid="preset-swatch-pine"]').trigger('click');

    expect(wrapper.emitted('select')).toEqual([['terracotta'], ['pine']]);
  });
});
