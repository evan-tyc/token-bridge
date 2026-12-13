import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ColorHexInput from '@/components/controls/ColorHexInput.vue';

describe('ColorHexInput', () => {
  it('does not emit or hijack 3-char shorthand while typing, and expands on Enter or blur', async () => {
    const wrapper = mount(ColorHexInput, {
      props: {
        id: 'primary',
        label: '主色',
        modelValue: '#1D4ED8',
      },
    });

    const textInput = wrapper.get('input[type="text"]');
    await textInput.trigger('focus');
    await textInput.setValue('#fff');

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    expect((textInput.element as HTMLInputElement).value).toBe('#fff');

    await textInput.trigger('keydown.enter');
    expect(wrapper.emitted('update:modelValue')).toEqual([['#FFFFFF']]);
    expect((textInput.element as HTMLInputElement).value).toBe('#FFFFFF');
  });

  it('emits valid 6-char hex live during typing and restores invalid input on blur', async () => {
    const wrapper = mount(ColorHexInput, {
      props: {
        id: 'secondary',
        label: '輔色',
        modelValue: '#0369A1',
      },
    });

    const textInput = wrapper.get('input[type="text"]');
    await textInput.trigger('focus');
    await textInput.setValue('c2410c');

    expect(wrapper.emitted('update:modelValue')).toEqual([['#C2410C']]);
    await wrapper.setProps({ modelValue: '#C2410C' });

    await textInput.setValue('zzzzzz');
    await textInput.trigger('blur');

    expect((textInput.element as HTMLInputElement).value).toBe('#C2410C');
    expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
  });

  it('syncs immediately from native color picker input', async () => {
    const wrapper = mount(ColorHexInput, {
      props: {
        id: 'surface',
        label: '卡片底色',
        modelValue: '#FFFFFF',
      },
    });

    const picker = wrapper.get('input[type="color"]');
    await picker.setValue('#15803d');

    expect(wrapper.emitted('update:modelValue')).toEqual([['#15803D']]);
    expect((wrapper.get('input[type="text"]').element as HTMLInputElement).value).toBe('#15803D');
  });

  it('allows pasting hex with generous surrounding whitespace without maxlength truncation', async () => {
    const wrapper = mount(ColorHexInput, {
      props: {
        id: 'primary',
        label: '主色',
        modelValue: '#000000',
      },
    });

    const textInput = wrapper.get('input[type="text"]');
    const pasted = '    #1D4ED8   '; // length 14 — maxlength=10 would truncate to '    #1D4ED'
    const maxLen = Number(textInput.attributes('maxlength'));
    expect(maxLen).toBeGreaterThanOrEqual(pasted.length);

    await textInput.trigger('focus');
    await textInput.setValue(pasted.slice(0, maxLen));
    await textInput.trigger('blur');

    expect((textInput.element as HTMLInputElement).value).toBe('#1D4ED8');
    expect(wrapper.emitted('update:modelValue')).toEqual([['#1D4ED8'], ['#1D4ED8']]);
  });

  it('shows inline invalid notice on blur restore and cancels cleanly on Escape without bubbling', async () => {
    const wrapper = mount(ColorHexInput, {
      props: {
        id: 'primary',
        label: '主色',
        modelValue: '#1D4ED8',
      },
    });

    const textInput = wrapper.get('input[type="text"]');
    await textInput.trigger('focus');
    await textInput.setValue('invalid-hex');
    await textInput.trigger('blur');

    expect((textInput.element as HTMLInputElement).value).toBe('#1D4ED8');
    expect(wrapper.get('[data-testid="hex-invalid-notice"]').text()).toContain('3 或 6 碼色碼');

    await textInput.trigger('focus');
    await textInput.setValue('#ABC');
    await textInput.trigger('keydown.escape');

    expect((textInput.element as HTMLInputElement).value).toBe('#1D4ED8');
    expect(wrapper.find('[data-testid="hex-invalid-notice"]').exists()).toBe(false);
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();

    // External modelValue update (e.g., header undo) clears lingering invalid notice
    await textInput.trigger('focus');
    await textInput.setValue('zzz');
    await textInput.trigger('blur');
    expect(wrapper.find('[data-testid="hex-invalid-notice"]').exists()).toBe(true);
    await wrapper.setProps({ modelValue: '#C2410C' });
    expect(wrapper.find('[data-testid="hex-invalid-notice"]').exists()).toBe(false);
  });

  it('uses 16px text below lg to prevent iOS auto-zoom and larger swatch touch target', () => {
    const wrapper = mount(ColorHexInput, {
      props: {
        id: 'primary',
        label: '主色',
        modelValue: '#1D4ED8',
      },
    });

    const textInput = wrapper.get('input[type="text"]');
    expect(textInput.classes()).toContain('text-base');
    expect(textInput.classes()).toContain('lg:text-[13px]');

    const pickerLabel = wrapper.get('label[for="primary-picker"]');
    expect(pickerLabel.classes()).toContain('h-8');
    expect(pickerLabel.classes()).toContain('w-8');
    expect(pickerLabel.classes()).toContain('lg:h-7');
    expect(pickerLabel.classes()).toContain('lg:w-7');
  });
});
