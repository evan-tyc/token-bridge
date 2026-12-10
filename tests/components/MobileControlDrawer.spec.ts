import { describe, expect, it } from 'vitest';
import { defineComponent, ref } from 'vue';
import { mount } from '@vue/test-utils';
import MobileControlDrawer from '@/components/layout/MobileControlDrawer.vue';

describe('MobileControlDrawer', () => {
  it('renders half-height drawer when open, switches to expanded height, and shows failCount badge', async () => {
    const wrapper = mount(MobileControlDrawer, {
      props: {
        open: true,
        expanded: false,
        failCount: 2,
      },
      slots: {
        default: '<div data-testid="drawer-slot">控制面板內容</div>',
      },
    });

    const drawer = wrapper.get('[data-testid="mobile-control-drawer"]');
    expect(drawer.classes()).toContain('h-[55dvh]');
    expect(wrapper.get('[data-testid="drawer-wcag-badge"]').text()).toBe('2 項未通過');
    expect(wrapper.get('[data-testid="drawer-slot"]').text()).toBe('控制面板內容');

    const expandBtn = wrapper.get('[data-testid="drawer-toggle-expand"]');
    expect(expandBtn.attributes('aria-expanded')).toBe('false');
    await expandBtn.trigger('click');
    expect(wrapper.emitted('toggle-expand')).toHaveLength(1);

    await wrapper.setProps({ expanded: true, failCount: 0 });
    expect(drawer.classes()).toContain('h-[85dvh]');
    expect(expandBtn.attributes('aria-expanded')).toBe('true');
    expect(wrapper.get('[data-testid="drawer-wcag-badge"]').text()).toBe('5/5 通過');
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
            :fail-count="0"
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
});
