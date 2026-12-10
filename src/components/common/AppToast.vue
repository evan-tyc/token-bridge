<script setup lang="ts">
import { Check, RotateCcw } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    message: string | null;
    actionLabel?: string;
    offsetClass?: string;
  }>(),
  {
    actionLabel: undefined,
    offsetClass: 'right-5 bottom-5',
  },
);

const emit = defineEmits<{
  action: [];
}>();
</script>

<template>
  <div
    v-if="props.message"
    role="status"
    aria-live="polite"
    class="fixed z-60 flex items-center justify-between gap-3 border border-zinc-900 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-md"
    :class="props.offsetClass"
  >
    <div class="flex min-w-0 items-center gap-2">
      <Check class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span class="truncate">{{ props.message }}</span>
    </div>

    <button
      v-if="props.actionLabel"
      type="button"
      data-testid="toast-action-button"
      class="inline-flex shrink-0 cursor-pointer items-center gap-1 border border-white/60 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      @click="emit('action')"
    >
      <RotateCcw class="h-3 w-3" aria-hidden="true" />
      <span>{{ props.actionLabel }}</span>
    </button>
  </div>
</template>
