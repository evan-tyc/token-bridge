import { describe, expect, it } from 'vitest';
import { defineComponent, ref } from 'vue';
import { mount } from '@vue/test-utils';
import MobileControlDrawer from '@/components/layout/MobileControlDrawer.vue';

describe('MobileControlDrawer', () => {
  it('renders half-height drawer when open, switches to expanded height, and supports parameterized props', async () => {
    const wrapper = mount(MobileControlDrawer, {
      props: {
        open: true,
        expanded: false,
        drawerId: 'mobile-control-drawer',
        title: '調色與檢核',
        badgeText: '2 項未通過',
        badgeTone: 'danger',
      },
      slots: {
        default: '<div data-testid="drawer-slot">控制面板內容</div>',
      },
    });

    const drawer = wrapper.get('[data-testid="mobile-control-drawer"]');
    expect(drawer.classes()).toContain('mobile-drawer-half');
    expect(drawer.classes()).not.toContain('mobile-drawer-expanded');
    expect(drawer.classes()).toContain('z-40');
    expect(drawer.classes()).not.toContain('z-50');
    expect(drawer.classes().some((cls) => /^h-\[.*d?vh\]$/.test(cls))).toBe(false);
    expect(wrapper.find('[data-testid="mobile-drawer-backdrop"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="drawer-drag-handle"]').exists()).toBe(true);
    expect(wrapper.get('#mobile-control-drawer-title').text()).toBe('調色與檢核');
    expect(wrapper.get('[data-testid="drawer-badge"]').text()).toBe('2 項未通過');
    expect(wrapper.get('[data-testid="drawer-badge"]').classes()).toContain('bg-red-700');
    expect(wrapper.get('[data-testid="drawer-slot"]').text()).toBe('控制面板內容');

    const expandBtn = wrapper.get('[data-testid="drawer-toggle-expand"]');
    expect(expandBtn.attributes('aria-expanded')).toBe('false');
    expect(expandBtn.attributes('aria-label')).toBe('展開調色與檢核抽屜高度');
    await expandBtn.trigger('click');
    expect(wrapper.emitted('toggle-expand')).toHaveLength(1);

    await wrapper.setProps({
      expanded: true,
      badgeText: '5/5 通過',
      badgeTone: 'success',
    });
    expect(drawer.classes()).toContain('mobile-drawer-expanded');
    expect(drawer.classes()).not.toContain('mobile-drawer-half');
    expect(expandBtn.attributes('aria-expanded')).toBe('true');
    expect(expandBtn.attributes('aria-label')).toBe('收合調色與檢核抽屜高度');
    expect(wrapper.get('[data-testid="drawer-badge"]').text()).toBe('5/5 通過');
    expect(wrapper.get('[data-testid="drawer-badge"]').classes()).toContain('bg-emerald-800');
  });

  it('supports custom drawerId/title without badge for reuse', () => {
    const wrapper = mount(MobileControlDrawer, {
      props: {
        open: true,
        expanded: false,
        drawerId: 'mobile-proposals-drawer',
        title: '團隊提案',
      },
    });

    const drawer = wrapper.get('[data-testid="mobile-proposals-drawer"]');
    expect(drawer.attributes('id')).toBe('mobile-proposals-drawer');
    expect(drawer.attributes('aria-labelledby')).toBe('mobile-proposals-drawer-title');
    expect(wrapper.get('#mobile-proposals-drawer-title').text()).toBe('團隊提案');
    expect(wrapper.find('[data-testid="drawer-badge"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="drawer-toggle-expand"]').attributes('aria-label')).toBe(
      '展開團隊提案抽屜高度',
    );
    expect(wrapper.get('[data-testid="drawer-close-button"]').attributes('aria-label')).toBe(
      '關閉團隊提案抽屜',
    );
  });

  it('declares vh fallback strictly before dvh in src/style.css drawer height classes', async () => {
    const fsModuleId = 'node:fs';
    const pathModuleId = 'node:path';
    const { readFileSync } = (await import(/* @vite-ignore */ fsModuleId)) as {
      readFileSync: (filePath: string, encoding: 'utf8') => string;
    };
    const { resolve } = (await import(/* @vite-ignore */ pathModuleId)) as {
      resolve: (...segments: string[]) => string;
    };
    const styleCss = readFileSync(resolve('src/style.css'), 'utf8');
    const halfMatch = styleCss.match(/\.mobile-drawer-half\s*\{([^}]*)\}/);
    const expandedMatch = styleCss.match(/\.mobile-drawer-expanded\s*\{([^}]*)\}/);

    expect(halfMatch?.[1]).toBeDefined();
    expect(expandedMatch?.[1]).toBeDefined();

    const halfBlock = halfMatch![1]!;
    expect(halfBlock.indexOf('height: 55vh')).toBeGreaterThanOrEqual(0);
    expect(halfBlock.indexOf('height: 55dvh')).toBeGreaterThan(halfBlock.indexOf('height: 55vh'));

    const expandedBlock = expandedMatch![1]!;
    expect(expandedBlock.indexOf('height: 85vh')).toBeGreaterThanOrEqual(0);
    expect(expandedBlock.indexOf('height: 85dvh')).toBeGreaterThan(
      expandedBlock.indexOf('height: 85vh'),
    );
  });

  it('binds Escape handler immediately when mounted with open: true', async () => {
    const wrapper = mount(MobileControlDrawer, {
      attachTo: document.body,
      props: {
        open: true,
        expanded: false,
      },
    });

    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(wrapper.emitted('close')).toEqual([[]]);
    wrapper.unmount();
  });

  it('closes on Escape unless disableEscape is true, and restores focus to trigger on close', async () => {
    const Host = defineComponent({
      components: { MobileControlDrawer },
      setup() {
        const open = ref(false);
        const expanded = ref(false);
        const disableEscape = ref(false);
        const triggerRef = ref<HTMLButtonElement | null>(null);
        return { open, expanded, disableEscape, triggerRef };
      },
      template: `
        <div>
          <button ref="triggerRef" data-testid="trigger" @click="open = true">開啟</button>
          <MobileControlDrawer
            :open="open"
            :expanded="expanded"
            :disable-escape="disableEscape"
            :return-focus-el="triggerRef"
            @close="open = false"
            @toggle-expand="expanded = !expanded"
          />
        </div>
      `,
    });

    const wrapper = mount(Host, { attachTo: document.body });
    const trigger = wrapper.get('[data-testid="trigger"]');
    await trigger.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(true);

    // Ignored when disableEscape is true
    wrapper.vm.disableEscape = true;
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(true);

    // Closes when disableEscape is false and restores focus to trigger
    wrapper.vm.disableEscape = false;
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    wrapper.unmount();
  });

  it('preserves scroll position across close and reopen', async () => {
    const wrapper = mount(MobileControlDrawer, {
      props: {
        open: true,
        expanded: false,
      },
      slots: {
        default: '<div style="height: 1200px">長內容</div>',
      },
    });

    const drawer = wrapper.get('[data-testid="mobile-control-drawer"]');
    const scrollEl = drawer.element.querySelector('.overflow-y-auto') as HTMLDivElement;
    expect(scrollEl).toBeTruthy();

    scrollEl.scrollTop = 240;
    scrollEl.dispatchEvent(new Event('scroll'));

    await wrapper.setProps({ open: false });
    expect(wrapper.find('[data-testid="mobile-control-drawer"]').exists()).toBe(false);

    await wrapper.setProps({ open: true });
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const reopenedScrollEl = wrapper
      .get('[data-testid="mobile-control-drawer"]')
      .element.querySelector('.overflow-y-auto') as HTMLDivElement;
    expect(reopenedScrollEl.scrollTop).toBe(240);
  });

  it('emits badge-click when drawer badge is clicked, and prioritizes pendingScrollTargetId over savedScrollTop on open', async () => {
    const wrapper = mount(MobileControlDrawer, {
      attachTo: document.body,
      props: {
        open: true,
        expanded: false,
        badgeText: '2 項未通過',
        badgeTone: 'danger',
        pendingScrollTargetId: null,
      },
      slots: {
        default:
          '<div style="height: 1200px"><h2 id="target-anchor" tabindex="-1">目標錨點</h2></div>',
      },
    });

    await wrapper.get('[data-testid="drawer-badge"]').trigger('click');
    expect(wrapper.emitted('badge-click')).toHaveLength(1);

    const scrollEl = wrapper
      .get('[data-testid="mobile-control-drawer"]')
      .element.querySelector('.overflow-y-auto') as HTMLDivElement;
    scrollEl.scrollTop = 240;
    scrollEl.dispatchEvent(new Event('scroll'));

    await wrapper.setProps({ open: false });
    await wrapper.setProps({ open: true, pendingScrollTargetId: 'target-anchor' });
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const targetEl = document.getElementById('target-anchor');
    expect(document.activeElement).toBe(targetEl);
    expect(wrapper.emitted('scroll-target-handled')).toHaveLength(1);
    wrapper.unmount();
  });

  it('guards savedScrollTop against intermediate smooth-scroll events after scrollToElementById', async () => {
    const wrapper = mount(MobileControlDrawer, {
      attachTo: document.body,
      props: {
        open: true,
        expanded: false,
      },
      slots: {
        default:
          '<div style="height: 1200px"><h2 id="guarded-anchor" tabindex="-1">錨點</h2></div>',
      },
    });

    const drawer = wrapper.get('[data-testid="mobile-control-drawer"]');
    const scrollEl = drawer.element.querySelector('.overflow-y-auto') as HTMLDivElement;
    scrollEl.scrollTo = () => {
      // Simulate browser async smooth scroll not having reached target yet
    };
    const anchor = document.getElementById('guarded-anchor')!;
    scrollEl.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    anchor.getBoundingClientRect = () => ({ top: 314 }) as DOMRect;

    const vm = wrapper.vm as unknown as { scrollToElementById: (id: string) => boolean };
    expect(vm.scrollToElementById('guarded-anchor')).toBe(true);

    // Mid-animation scroll frame reports low scrollTop -> must NOT clobber savedScrollTop (300)
    scrollEl.scrollTop = 20;
    scrollEl.dispatchEvent(new Event('scroll'));

    await wrapper.setProps({ open: false });
    await wrapper.setProps({ open: true });
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const reopenedScrollEl = wrapper
      .get('[data-testid="mobile-control-drawer"]')
      .element.querySelector('.overflow-y-auto') as HTMLDivElement;
    expect(reopenedScrollEl.scrollTop).toBe(300);
    wrapper.unmount();
  });

  it('renders tabs slot above and outside the overflow-y-auto scroll container', () => {
    const wrapper = mount(MobileControlDrawer, {
      props: {
        open: true,
        expanded: false,
      },
      slots: {
        tabs: '<div data-testid="drawer-tabs-slot">固定頁籤列</div>',
        default: '<div data-testid="drawer-body-slot">捲動內容</div>',
      },
    });

    const drawer = wrapper.get('[data-testid="mobile-control-drawer"]');
    const tabsEl = drawer.get('[data-testid="drawer-tabs-slot"]').element;
    const bodyEl = drawer.get('[data-testid="drawer-body-slot"]').element;
    const scrollEl = drawer.element.querySelector('.overflow-y-auto') as HTMLDivElement;

    expect(scrollEl).toBeTruthy();
    expect(drawer.element.contains(tabsEl)).toBe(true);
    expect(scrollEl.contains(tabsEl)).toBe(false);
    expect(scrollEl.contains(bodyEl)).toBe(true);
    wrapper.unmount();
  });
});
