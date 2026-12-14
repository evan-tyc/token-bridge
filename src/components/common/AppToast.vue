<script setup lang="ts">
import { Check, RotateCcw, X } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    message: string | null;
    actionLabel?: string;
    dismissible?: boolean;
    offsetClass?: string;
  }>(),
  {
    actionLabel: undefined,
    dismissible: false,
    offsetClass: 'inset-x-3 bottom-5 sm:inset-x-auto sm:right-5',
  },
);

const emit = defineEmits<{
  action: [];
  dismiss: [];
}>();
</script>

<template>
  <div
    aria-live="polite"
    aria-atomic="true"
    data-testid="toast-live-region"
    class="pointer-events-none fixed z-60 flex justify-center sm:justify-end"
    :class="props.offsetClass"
  >
    <div
      v-if="props.message"
      role="status"
      class="pointer-events-auto flex w-full max-w-[calc(100vw-1.5rem)] items-center justify-between gap-2 border border-zinc-900 bg-zinc-900 px-3 py-2 text-[13px] font-medium text-white shadow-md sm:w-auto sm:max-w-md sm:gap-3 sm:px-4 sm:py-2.5 dark:border-lava dark:bg-gorilla-canvas dark:text-zinc-100"
    >
      <div class="flex min-w-0 items-center gap-2">
        <Check class="h-3.5 w-3.5 shrink-0 dark:text-lava" aria-hidden="true" />
        <span class="leading-snug">{{ props.message }}</span>
      </div>

      <div v-if="props.actionLabel || props.dismissible" class="flex shrink-0 items-center gap-1.5">
        <button
          v-if="props.actionLabel"
          type="button"
          data-testid="toast-action-button"
          class="inline-flex shrink-0 cursor-pointer items-center gap-1 border border-white/60 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white dark:border-lava dark:text-lava dark:hover:bg-lava dark:hover:text-lava-ink dark:focus-visible:outline-lava"
          @click="emit('action')"
        >
          <RotateCcw class="h-3 w-3" aria-hidden="true" />
          <span>{{ props.actionLabel }}</span>
        </button>

        <button
          v-if="props.dismissible"
          type="button"
          data-testid="toast-dismiss-button"
          aria-label="關閉提示"
          class="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-zinc-300 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white dark:text-gorilla-muted dark:hover:bg-white/10 dark:hover:text-zinc-100 dark:focus-visible:outline-lava"
          @click="emit('dismiss')"
        >
          <X class="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
</template>
