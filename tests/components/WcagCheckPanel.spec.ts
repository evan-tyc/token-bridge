import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import WcagCheckPanel from '@/components/controls/WcagCheckPanel.vue';
import { createDefaultTokens } from '@/constants/tokens';
import type { WcagCheckResult } from '@/types/tokens';
import { evaluateWcagChecks } from '@/utils/wcag';

describe('WcagCheckPanel', () => {
  it('renders header 03, pass summary, 5 pairs with floored ratios, and Scheme A badges', () => {
    const results = evaluateWcagChecks(createDefaultTokens());
    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 5,
      },
    });

    expect(wrapper.text()).toContain('03');
    expect(wrapper.text()).toContain('無障礙檢核');
    expect(wrapper.get('[data-testid="wcag-summary"]').text()).toBe('5/5 通過');

    const rows = wrapper.findAll('[data-testid="wcag-row"]');
    expect(rows).toHaveLength(5);

    const expected = [
      { name: '主文字 / 頁面底色', ratio: '17.06:1', badge: 'AAA' },
      { name: '主文字 / 卡片底色', ratio: '17.85:1', badge: 'AAA' },
      { name: '次文字 / 頁面底色', ratio: '7.24:1', badge: 'AAA' },
      { name: '次文字 / 卡片底色', ratio: '7.57:1', badge: 'AAA' },
      { name: '主色按鈕字 / 主色', ratio: '6.70:1', badge: 'AA' },
    ];

    rows.forEach((row, index) => {
      const target = expected[index]!;
      expect(row.classes()).toContain('grid-cols-[minmax(0,1fr)_4.5rem_3.75rem]');
      expect(row.text()).toContain(target.name);

      const ratioEl = row.get('[data-testid="wcag-ratio"]');
      expect(ratioEl.text()).toBe(target.ratio);
      expect(ratioEl.classes()).toEqual(
        expect.arrayContaining(['text-right', 'font-mono', 'tabular-nums']),
      );

      const badgeEl = row.get('[data-testid="wcag-badge"]');
      expect(badgeEl.text()).toBe(target.badge);
      expect(badgeEl.classes()).toEqual(expect.arrayContaining(['w-[3.75rem]', 'justify-center']));
    });
  });

  it('renders partial pass summary and all three Scheme A badge states without action buttons', () => {
    const sampleResults: WcagCheckResult[] = [
      {
        pairId: 'textPrimaryOnBackground',
        pairName: '主文字 / 頁面底色',
        ratio: 17.06,
        passAA: true,
        passAAA: true,
      },
      {
        pairId: 'textPrimaryOnSurface',
        pairName: '主文字 / 卡片底色',
        ratio: 17.85,
        passAA: true,
        passAAA: true,
      },
      {
        pairId: 'textMutedOnBackground',
        pairName: '次文字 / 頁面底色',
        ratio: 5.12,
        passAA: true,
        passAAA: false,
      },
      {
        pairId: 'textMutedOnSurface',
        pairName: '次文字 / 卡片底色',
        ratio: 5.36,
        passAA: true,
        passAAA: false,
      },
      {
        pairId: 'onPrimaryOnPrimary',
        pairName: '主色按鈕字 / 主色',
        ratio: 1.49,
        passAA: false,
        passAAA: false,
      },
    ];

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results: sampleResults,
        passCount: 4,
      },
    });

    const summary = wrapper.get('[data-testid="wcag-summary"]');
    expect(summary.text()).toBe('4/5 通過');
    expect(summary.classes()).toContain('text-red-700');

    const badges = wrapper.findAll('[data-testid="wcag-badge"]').map((el) => el.text());
    expect(badges).toEqual(['AAA', 'AAA', 'AA', 'AA', '未通過']);

    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it('reveals prioritized primaryTextMode switch and secondary color fix when mode switch passes AA', async () => {
    const results: WcagCheckResult[] = [
      {
        pairId: 'onPrimaryOnPrimary',
        pairName: '主色按鈕字 / 主色',
        ratio: 1.49,
        passAA: false,
        passAAA: false,
        suggestedPrimaryTextMode: 'dark',
        suggestedFixHex: '#B88600',
      },
    ];

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 0,
      },
    });

    const modeBtn = wrapper.get('[data-testid="wcag-fix-primary-mode-btn"]');
    expect(modeBtn.text()).toContain('按鈕改為深字');

    const colorBtn = wrapper.get('[data-testid="wcag-fix-color-btn"]');
    expect(colorBtn.text()).toContain('主色改為');
    expect(colorBtn.text()).toContain('#B88600');

    await modeBtn.trigger('click');
    await colorBtn.trigger('click');

    expect(wrapper.emitted('apply-primary-text-mode')).toHaveLength(1);
    expect(wrapper.emitted('apply-color-fix')).toEqual([['onPrimaryOnPrimary']]);
  });

  it('hides primaryTextMode button in mid-lightness dual-fail zone and shows only OKLCH color fix', async () => {
    const results: WcagCheckResult[] = [
      {
        pairId: 'onPrimaryOnPrimary',
        pairName: '主色按鈕字 / 主色',
        ratio: 4.29,
        passAA: false,
        passAAA: false,
        suggestedFixHex: '#767676',
      },
    ];

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 0,
      },
    });

    expect(wrapper.find('[data-testid="wcag-fix-primary-mode-btn"]').exists()).toBe(false);
    const colorBtn = wrapper.get('[data-testid="wcag-fix-color-btn"]');
    expect(colorBtn.text()).toContain('主色改為');
    expect(colorBtn.text()).toContain('#767676');

    await colorBtn.trigger('click');
    expect(wrapper.emitted('apply-color-fix')).toEqual([['onPrimaryOnPrimary']]);
  });

  it('renders text fix button or disabled unfixable state with reason', async () => {
    const results: WcagCheckResult[] = [
      {
        pairId: 'textPrimaryOnBackground',
        pairName: '主文字 / 頁面底色',
        ratio: 2.8,
        passAA: false,
        passAAA: false,
        suggestedFixHex: '#1E293B',
      },
      {
        pairId: 'textMutedOnBackground',
        pairName: '次文字 / 頁面底色',
        ratio: 1.41,
        passAA: false,
        passAAA: false,
        suggestedFixHex: '#64748B',
      },
      {
        pairId: 'textPrimaryOnSurface',
        pairName: '主文字 / 卡片底色',
        ratio: 3.1,
        passAA: false,
        passAAA: false,
        unfixableReason: '兩底色明暗落差過大，請將頁面與卡片底色調為相近明暗基調',
      },
    ];

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 0,
      },
    });

    const fixBtns = wrapper.findAll('[data-testid="wcag-fix-color-btn"]');
    expect(fixBtns).toHaveLength(2);
    expect(fixBtns[0]!.text()).toContain('主文字改為');
    expect(fixBtns[0]!.text()).toContain('#1E293B');
    expect(fixBtns[1]!.text()).toContain('次文字改為');
    expect(fixBtns[1]!.text()).toContain('#64748B');
    await fixBtns[1]!.trigger('click');
    expect(wrapper.emitted('apply-color-fix')).toEqual([['textMutedOnBackground']]);

    const unfixableBtn = wrapper.get('[data-testid="wcag-unfixable-btn"]');
    expect(unfixableBtn.text()).toContain('無法自動修正');
    expect(unfixableBtn.attributes('disabled')).toBeDefined();
    expect(wrapper.get('[data-testid="wcag-unfixable-reason"]').text()).toContain(
      '兩底色明暗落差過大',
    );
  });
});
