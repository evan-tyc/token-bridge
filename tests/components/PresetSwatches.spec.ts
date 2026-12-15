import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import PresetSwatches from '@/components/controls/PresetSwatches.vue';
import { TOKEN_PRESETS } from '@/constants/tokens';

describe('PresetSwatches', () => {
  it('renders 基準色卡 header, SWATCHES · 04 tag, 2x2 grid, and 4 starter preset buttons', () => {
    const wrapper = mount(PresetSwatches, {
      props: {
        presets: TOKEN_PRESETS,
        activePresetId: 'ultramarine',
      },
    });

    expect(wrapper.text()).toContain('基準色卡');
    expect(wrapper.text()).toContain('SWATCHES · 04');
    expect(wrapper.text()).toContain('群青');
    expect(wrapper.text()).toContain('赤陶');
    expect(wrapper.text()).toContain('松綠');
    expect(wrapper.text()).toContain('墨夜');

    const aBtn = wrapper.get('[data-testid="preset-swatch-ultramarine"]');
    const bBtn = wrapper.get('[data-testid="preset-swatch-terracotta"]');
    const cBtn = wrapper.get('[data-testid="preset-swatch-pine"]');
    const dBtn = wrapper.get('[data-testid="preset-swatch-midnight"]');

    expect(wrapper.get('section > div').classes()).toContain('h-6');
    expect(wrapper.get('section > div.grid').classes()).toContain('grid-cols-2');

    expect(aBtn.attributes('aria-pressed')).toBe('true');
    expect(aBtn.classes()).toContain('border-zinc-300');
    expect(aBtn.classes()).not.toContain('ring-zinc-900');
    expect(aBtn.get('[data-testid="preset-code-badge"]').text()).toBe('A');
    expect(aBtn.get('[data-testid="preset-code-badge"]').classes()).toEqual(
      expect.arrayContaining(['bg-zinc-900', 'text-white']),
    );

    expect(bBtn.attributes('aria-pressed')).toBe('false');
    expect(bBtn.get('[data-testid="preset-code-badge"]').classes()).toEqual(
      expect.arrayContaining(['bg-zinc-100', 'text-zinc-600']),
    );
    expect(cBtn.attributes('aria-pressed')).toBe('false');
    expect(dBtn.attributes('aria-pressed')).toBe('false');
    expect(dBtn.get('[data-testid="preset-code-badge"]').text()).toBe('D');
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
    await wrapper.get('[data-testid="preset-swatch-midnight"]').trigger('click');

    expect(wrapper.emitted('select')).toEqual([['terracotta'], ['pine'], ['midnight']]);
  });
});
