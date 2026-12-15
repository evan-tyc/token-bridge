<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { AnimatePresence, Motion } from 'motion-v';
import { nextTick, onBeforeUnmount, ref } from 'vue';
import { useDialogA11y } from '@/composables/useDialogA11y';
import { UI_MODAL_CLOSE_ICON_BTN } from '@/constants/uiClasses';
import { SPRING_SNAPPY, animateModalContentStagger, createMotionContext } from '@/utils/motion';

const props = withDefaults(
  defineProps<{
    open: boolean;
    titleId: string;
    descriptionId: string;
    closeAriaLabel: string;
    backdropTestId?: string;
    dialogTestId?: string;
    bodyTestId?: string;
    closeButtonTestId?: string;
    bodyRole?: string;
    bodyAriaLabel?: string;
    bodyTabindex?: number;
    bodyClass?: string;
    footerClass?: string;
    onAfterOpen?: () => void;
  }>(),
  {
    backdropTestId: undefined,
    dialogTestId: undefined,
    bodyTestId: undefined,
    closeButtonTestId: undefined,
    bodyRole: undefined,
    bodyAriaLabel: undefined,
    bodyTabindex: undefined,
    bodyClass: 'space-y-4 p-4 sm:p-5',
    footerClass: 'justify-end',
    onAfterOpen: undefined,
  },
);

const emit = defineEmits<{
  close: [];
}>();

const dialogRef = ref<unknown>(null);
const closeButtonRef = ref<HTMLButtonElement | null>(null);
const bodyRef = ref<HTMLDivElement | null>(null);
const motionCtx = createMotionContext();

useDialogA11y({
  open: () => props.open,
  onCloseRequest: () => emit('close'),
  containerEl: () => dialogRef.value,
  onOpen: async () => {
    await nextTick();
    if (!props.open) {
      return;
    }
    if (bodyRef.value) {
      bodyRef.value.scrollTop = 0;
      motionCtx.revert();
      motionCtx.add(() => {
        animateModalContentStagger(bodyRef.value);
      });
    }
    if (props.onAfterOpen) {
      props.onAfterOpen();
    } else {
      closeButtonRef.value?.focus({ preventScroll: true });
    }
  },
  onClose: () => {
    motionCtx.revert();
  },
});

onBeforeUnmount(() => {
  motionCtx.revert();
});
</script>

<template>
  <AnimatePresence>
    <Motion
      v-if="props.open"
      :key="props.dialogTestId ?? props.titleId"
      :data-testid="props.backdropTestId"
      :initial="{ opacity: 0 }"
      :animate="{ opacity: 1 }"
      :exit="{ opacity: 0, pointerEvents: 'none' }"
      :transition="{ duration: 0.16, ease: 'easeOut' }"
      class="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-zinc-900/50 p-3 backdrop-blur-[5px] [perspective:1200px] sm:p-4 dark:bg-black/70"
      @click.self="emit('close')"
    >
      <Motion
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="props.titleId"
        :aria-describedby="props.descriptionId"
        :data-testid="props.dialogTestId"
        :initial="{ opacity: 0, y: 48, scale: 0.86, rotateX: 8 }"
        :animate="{ opacity: 1, y: 0, scale: 1, rotateX: 0 }"
        :exit="{
          opacity: 0,
          y: 26,
          scale: 0.92,
          transition: { duration: 0.16, ease: 'easeIn' },
        }"
        :transition="SPRING_SNAPPY"
        class="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden overscroll-contain border border-zinc-900 bg-white text-zinc-900 shadow-lg sm:max-h-[calc(100dvh-2rem)] dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100"
      >
        <div
          class="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-900 px-4 py-3.5 sm:px-5 dark:border-gorilla-border-strong"
        >
          <div class="min-w-0">
            <h2 :id="props.titleId" class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <slot name="title" />
            </h2>
            <p
              :id="props.descriptionId"
              class="mt-0.5 text-xs text-zinc-600 dark:text-gorilla-muted"
            >
              <slot name="description" />
            </p>
          </div>

          <button
            ref="closeButtonRef"
            type="button"
            :data-testid="props.closeButtonTestId"
            :aria-label="props.closeAriaLabel"
            :class="UI_MODAL_CLOSE_ICON_BTN"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          ref="bodyRef"
          :data-testid="props.bodyTestId"
          :role="props.bodyRole"
          :aria-label="props.bodyAriaLabel"
          :tabindex="props.bodyTabindex"
          class="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          :class="props.bodyClass"
        >
          <slot />
        </div>

        <div
          class="flex shrink-0 flex-wrap items-center gap-2.5 border-t border-zinc-900 px-4 py-3 sm:px-5 dark:border-gorilla-border-strong"
          :class="props.footerClass"
        >
          <slot name="footer" />
        </div>
      </Motion>
    </Motion>
  </AnimatePresence>
</template>
