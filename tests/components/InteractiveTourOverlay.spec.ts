import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import InteractiveTourOverlay from '@/components/common/InteractiveTourOverlay.vue';
import { DESKTOP_TOUR_STEPS } from '@/constants/tour';

describe('InteractiveTourOverlay', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
  });

  it('navigates all 4 steps via buttons and arrow keys, invokes prepareStep, and emits complete', async () => {
    const prepareStep = vi.fn();
    const wrapper = mount(InteractiveTourOverlay, {
      attachTo: document.body,
      props: {
        open: true,
        steps: DESKTOP_TOUR_STEPS,
        prepareStep,
      },
    });

    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 1 / 4');
    expect(wrapper.get('#tour-step-title').text()).toBe('基準色卡與色彩配置');
    expect(wrapper.find('[data-testid="tour-prev-btn"]').exists()).toBe(false);
    expect(prepareStep).toHaveBeenCalledWith(DESKTOP_TOUR_STEPS[0]);

    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 2 / 4');
    expect(wrapper.get('#tour-step-title').text()).toBe('WCAG 紅綠燈與一鍵修正');
    expect(wrapper.find('[data-testid="tour-prev-btn"]').exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 3 / 4');
    expect(wrapper.get('#tour-step-title').text()).toBe('即時預覽與無障礙模擬');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 2 / 4');

    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-testid="tour-step-counter"]').text()).toBe('步驟 4 / 4');
    expect(wrapper.get('[data-testid="tour-next-btn"]').text()).toContain('完成導覽');

    await wrapper.get('[data-testid="tour-next-btn"]').trigger('click');
    expect(wrapper.emitted('complete')).toHaveLength(1);
    wrapper.unmount();
  });

  it('traps Tab/Shift+Tab focus, closes on Escape, and restores focus to returnFocusEl', async () => {
    const Host = defineComponent({
      components: { InteractiveTourOverlay },
      setup() {
        const open = ref(false);
        const triggerRef = ref<HTMLButtonElement | null>(null);
        return { open, triggerRef, steps: DESKTOP_TOUR_STEPS };
      },
      template: `
        <div>
          <button ref="triggerRef" data-testid="tour-trigger" type="button" @click="open = true">說明</button>
          <InteractiveTourOverlay
            :open="open"
            :steps="steps"
            :return-focus-el="triggerRef"
            @close="open = false"
            @complete="open = false"
          />
        </div>
      `,
    });

    const wrapper = mount(Host, { attachTo: document.body });
    const trigger = wrapper.get('[data-testid="tour-trigger"]');
    await trigger.trigger('click');
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const closeBtn = wrapper.get('[data-testid="tour-close-btn"]');
    const nextBtn = wrapper.get('[data-testid="tour-next-btn"]');
    expect(document.activeElement).toBe(nextBtn.element);

    // Tab wraps from last focusable (nextBtn) to first (closeBtn)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(document.activeElement).toBe(closeBtn.element);

    // Shift+Tab wraps back to last focusable (nextBtn)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
    expect(document.activeElement).toBe(nextBtn.element);

    // Escape closes and returns focus to trigger
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="tour-overlay"]').exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    wrapper.unmount();
  });

  it('renders spotlight cutout ring when target element has non-zero bounding rect', async () => {
    const target = document.createElement('div');
    target.setAttribute('data-tour-target', 'colors');
    target.getBoundingClientRect = () =>
      ({
        left: 20,
        top: 80,
        right: 340,
        bottom: 380,
        width: 320,
        height: 300,
        x: 20,
        y: 80,
        toJSON: () => ({}),
      }) as DOMRect;
    document.body.appendChild(target);

    const wrapper = mount(InteractiveTourOverlay, {
      attachTo: document.body,
      props: {
        open: true,
        steps: DESKTOP_TOUR_STEPS,
      },
    });

    await flushPromises();

    const ring = wrapper.get('[data-testid="tour-spotlight-ring"]');
    expect(ring.attributes('style')).toContain('width: 332px');
    expect(ring.attributes('style')).toContain('height: 312px');

    wrapper.unmount();
    target.remove();
  });
});
