import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import WcagCheckPanel from '@/components/controls/WcagCheckPanel.vue';
import { createDefaultTokens } from '@/constants/tokens';
import type { WcagCheckResult } from '@/types/tokens';
import {
  evaluateDualBackgroundConflict,
  evaluateWcagChecks,
  formatContrastRatio,
} from '@/utils/wcag';
import { UNFIXABLE_DUAL_BG_REASON } from '@/utils/wcagAutoFix';

describe('WcagCheckPanel', () => {
  it('renders header 03, pass summary, 5 pairs with floored ratios, and Scheme A badges', () => {
    const results = evaluateWcagChecks(createDefaultTokens());
    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 5,
      },
    });

    expect(wrapper.text()).toContain('02');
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
      expect(row.classes()).toContain('grid-cols-[minmax(0,1fr)_3.75rem_4rem]');
      expect(row.text()).toContain(target.name);

      const ratioEl = row.get('[data-testid="wcag-ratio"]');
      expect(ratioEl.text()).toBe(target.ratio);
      expect(ratioEl.classes()).toEqual(
        expect.arrayContaining(['text-right', 'font-mono', 'tabular-nums']),
      );

      const badgeEl = row.get('[data-testid="wcag-badge"]');
      expect(badgeEl.text()).toBe(target.badge);
      expect(badgeEl.classes()).toEqual(expect.arrayContaining(['w-16', 'justify-center']));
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
    expect(modeBtn.classes()).toContain('rounded-none');
    expect(modeBtn.classes()).toContain('bg-zinc-900');

    const colorBtn = wrapper.get('[data-testid="wcag-fix-color-btn"]');
    expect(colorBtn.text()).toContain('主色改為');
    expect(colorBtn.text()).toContain('#B88600');
    expect(colorBtn.classes()).toContain('rounded-none');
    expect(colorBtn.classes()).toContain('bg-white');
    expect(wrapper.findAll('svg')).toHaveLength(0);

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

  it('renders full-width flat unindented text fix buttons or fallback unfixable state when conflict prop is omitted', async () => {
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
        unfixableReason: UNFIXABLE_DUAL_BG_REASON,
      },
    ];

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 0,
      },
    });

    expect(wrapper.findAll('svg')).toHaveLength(0);
    expect(wrapper.html()).not.toContain('pl-4');
    expect(wrapper.html()).not.toContain('shadow-[');
    expect(wrapper.html()).not.toContain('active:translate-y-px');

    const fixBtns = wrapper.findAll('[data-testid="wcag-fix-color-btn"]');
    expect(fixBtns).toHaveLength(2);
    expect(fixBtns[0]!.classes()).toEqual(
      expect.arrayContaining(['w-full', 'justify-between', 'rounded-none', 'bg-white']),
    );
    expect(fixBtns[0]!.text()).toContain('主文字改為');
    expect(fixBtns[0]!.text()).toContain('#1E293B');
    expect(fixBtns[1]!.text()).toContain('次文字改為');
    expect(fixBtns[1]!.text()).toContain('#64748B');
    await fixBtns[1]!.trigger('click');
    expect(wrapper.emitted('apply-color-fix')).toEqual([['textMutedOnBackground']]);

    const unfixableBtn = wrapper.get('[data-testid="wcag-unfixable-btn"]');
    expect(unfixableBtn.text()).toContain('無法自動修正');
    expect(unfixableBtn.attributes('disabled')).toBeDefined();
    expect(wrapper.get('[data-testid="wcag-unfixable-reason"]').text()).toContain('一深一淺');
  });

  it('renders single dual-background conflict card without duplicate disabled rows, icons, shadows, or indentation', async () => {
    const config = createDefaultTokens();
    config.colors.background = '#0001F7';
    config.colors.primary = '#FACC15';

    const results = evaluateWcagChecks(config);
    const conflict = evaluateDualBackgroundConflict(config);
    expect(conflict).not.toBeNull();

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 2,
        dualBackgroundConflict: conflict,
      },
    });

    expect(wrapper.findAll('[data-testid="wcag-dual-bg-conflict"]')).toHaveLength(1);
    expect(wrapper.findAll('[data-testid="wcag-unfixable-btn"]')).toHaveLength(0);
    expect(wrapper.findAll('[data-testid="wcag-unfixable-reason"]')).toHaveLength(0);
    expect(wrapper.findAll('svg')).toHaveLength(0);
    expect(wrapper.html()).not.toContain('pl-4');
    expect(wrapper.html()).not.toContain('shadow-[');
    expect(wrapper.html()).not.toContain('active:translate-y-px');

    expect(wrapper.get('[data-testid="wcag-dual-bg-description"]').text()).toBe(
      '頁面底色偏深、卡片底色偏淺，單一文字無法同時兼顧',
    );

    const lightBtn = wrapper.get('[data-testid="wcag-dual-bg-option-light"]');
    const darkBtn = wrapper.get('[data-testid="wcag-dual-bg-option-dark"]');

    expect(lightBtn.classes()).toEqual(
      expect.arrayContaining(['rounded-none', 'bg-zinc-900', 'text-white']),
    );
    expect(darkBtn.classes()).toEqual(
      expect.arrayContaining(['rounded-none', 'bg-white', 'text-zinc-900']),
    );

    expect(lightBtn.text()).toContain('改為淺底');
    expect(lightBtn.text()).toContain('頁面底色');
    expect(lightBtn.text()).toContain(conflict!.options[0].targetBgHex);
    expect(lightBtn.attributes('aria-label')).toContain('改為淺底：將頁面底色改為');

    expect(darkBtn.text()).toContain('改為深底');
    expect(darkBtn.text()).toContain('調卡片＋主／次文字');
    expect(darkBtn.attributes('aria-label')).toBe('改為深底：調整卡片底色、主文字與次文字');

    const previews = wrapper.findAll('[data-testid="wcag-dual-bg-preview"]');
    expect(previews).toHaveLength(2);
    expect(previews[0]!.text()).toBe('Aa');
    expect(previews[0]!.attributes('aria-hidden')).toBe('true');
    expect(previews[0]!.attributes('style')).toBeTruthy();

    // Independent onPrimaryOnPrimary failure still shows its 50/50 dual fix row
    expect(wrapper.find('[data-testid="wcag-fix-primary-mode-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="wcag-fix-color-btn"]').exists()).toBe(true);

    await lightBtn.trigger('click');
    await darkBtn.trigger('click');
    expect(wrapper.emitted('apply-dual-bg-fix')).toEqual([['light'], ['dark']]);
  });

  it('deduplicates identical color fix buttons when the same text color fails on both backgrounds', async () => {
    const config = createDefaultTokens();
    config.colors.textMuted = '#CBD5E1';
    const results = evaluateWcagChecks(config);

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 3,
      },
    });

    const fixBtns = wrapper.findAll('[data-testid="wcag-fix-color-btn"]');
    expect(fixBtns).toHaveLength(1);
    expect(wrapper.findAll('[data-testid="wcag-dedup-hint"]')).toHaveLength(1);
    expect(wrapper.get('[data-testid="wcag-dedup-hint"]').text()).toContain('次文字');

    await fixBtns[0]!.trigger('click');
    expect(wrapper.emitted('apply-color-fix')).toEqual([['textMutedOnBackground']]);
  });

  it('uses @container responsive layout, leading-snug on wrapped fix buttons, and visible heading focus ring', () => {
    const config = createDefaultTokens();
    config.colors.background = '#0001F7';
    config.colors.primary = '#FACC15';
    const results = evaluateWcagChecks(config);
    const conflict = evaluateDualBackgroundConflict(config);

    const wrapper = mount(WcagCheckPanel, {
      props: {
        results,
        passCount: 2,
        dualBackgroundConflict: conflict,
      },
    });

    const section = wrapper.get('section');
    expect(section.classes()).toContain('@container');

    const heading = wrapper.get('#section-wcag-heading');
    expect(heading.classes()).toContain('focus:outline-2');
    expect(heading.classes()).not.toContain('focus:outline-none');

    const conflictGrid = wrapper.get('[data-testid="wcag-dual-bg-conflict"] > div');
    expect(conflictGrid.classes()).toContain('@[320px]:grid-cols-2');

    const modeBtn = wrapper.get('[data-testid="wcag-fix-primary-mode-btn"]');
    const colorBtn = wrapper.get('[data-testid="wcag-fix-color-btn"]');
    expect(modeBtn.classes()).toContain('leading-snug');
    expect(modeBtn.classes()).not.toContain('leading-none');
    expect(colorBtn.classes()).toContain('leading-snug');
    expect(colorBtn.classes()).toContain('flex-wrap');
  });

  it('updates displayed ratios immediately on non-fix edits and settles cleanly under reduced motion', async () => {
    const initial = createDefaultTokens();
    const initialResults = evaluateWcagChecks(initial);
    const wrapper = mount(WcagCheckPanel, {
      props: {
        results: initialResults,
        passCount: 5,
        fixAnimation: null,
      },
    });

    // Continuous edit without incrementing fixAnimation nonce updates immediately
    const edited = createDefaultTokens();
    edited.colors.textPrimary = '#64748B';
    const editedResults = evaluateWcagChecks(edited);
    await wrapper.setProps({ results: editedResults, passCount: 3 });
    expect(wrapper.findAll('[data-testid="wcag-ratio"]')[0]?.text()).toBe(
      formatContrastRatio(editedResults[0]!.ratio),
    );

    // Fix event under reduced motion updates immediately without lag
    const prevMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;

    await wrapper.setProps({
      results: initialResults,
      passCount: 5,
      fixAnimation: {
        nonce: 1,
        prevRatios: {
          textPrimaryOnBackground: 4.6,
          textPrimaryOnSurface: 4.76,
          textMutedOnBackground: 7.24,
          textMutedOnSurface: 7.57,
          onPrimaryOnPrimary: 6.7,
        },
        prevPassAA: {
          textPrimaryOnBackground: true,
          textPrimaryOnSurface: true,
          textMutedOnBackground: true,
          textMutedOnSurface: true,
          onPrimaryOnPrimary: true,
        },
      },
    });

    expect(wrapper.findAll('[data-testid="wcag-ratio"]')[0]?.text()).toBe('17.06:1');
    window.matchMedia = prevMatchMedia;
  });
});
