import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import FontSizeSegmentedControl from '@/components/controls/FontSizeSegmentedControl.vue';

describe('FontSizeSegmentedControl', () => {
  it('renders 5 options (14-18px) with active inverted styling and radiogroup semantics', () => {
    const wrapper = mount(FontSizeSegmentedControl, {
      props: {
        id: 'font-size',
        label: '基準字級',
        modelValue: 16,
      },
    });

    expect(wrapper.text()).toContain('基準字級');
    expect(wrapper.text()).toContain('16px');
    expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true);

    const radios = wrapper.findAll('[role="radio"]');
    expect(radios).toHaveLength(5);
    expect(radios.map((btn) => btn.text())).toEqual(['14', '15', '16', '17', '18']);

    expect(radios[2]!.attributes('aria-checked')).toBe('true');
    expect(radios[2]!.attributes('tabindex')).toBe('0');
    expect(radios[2]!.classes()).toContain('text-white');
    const activePill = radios[2]!.get('[data-testid="segmented-active-pill"]');
    expect(activePill.classes()).toContain('bg-zinc-900');

    expect(radios[0]!.attributes('aria-checked')).toBe('false');
    expect(radios[0]!.attributes('tabindex')).toBe('-1');
    expect(radios[0]!.find('[data-testid="segmented-active-pill"]').exists()).toBe(false);
  });

  it('emits update:modelValue on click and keyboard navigation (ArrowRight, ArrowLeft, Home, End)', async () => {
    const wrapper = mount(FontSizeSegmentedControl, {
      attachTo: document.body,
      props: {
        id: 'font-size',
        label: '基準字級',
        modelValue: 16,
      },
    });

    const radios = wrapper.findAll('[role="radio"]');
    await radios[4]!.trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([18]);

    await wrapper.setProps({ modelValue: 16 });
    await radios[2]!.trigger('keydown', { key: 'ArrowRight' });
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([17]);
    expect(document.activeElement).toBe(radios[3]!.element);

    await radios[3]!.trigger('keydown', { key: 'ArrowLeft' });
    expect(wrapper.emitted('update:modelValue')?.[2]).toEqual([16]);
    expect(document.activeElement).toBe(radios[2]!.element);

    await radios[2]!.trigger('keydown', { key: 'Home' });
    expect(wrapper.emitted('update:modelValue')?.[3]).toEqual([14]);
    expect(document.activeElement).toBe(radios[0]!.element);

    await radios[0]!.trigger('keydown', { key: 'End' });
    expect(wrapper.emitted('update:modelValue')?.[4]).toEqual([18]);
    expect(document.activeElement).toBe(radios[4]!.element);

    wrapper.unmount();
  });
});
