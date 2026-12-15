<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { normalizeFullHexColor, normalizeHexColor } from '@/utils/color';
import { animateSwatchFlash, createMotionContext } from '@/utils/motion';

const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    modelValue: string;
    highlighted?: boolean;
    hasWcagWarning?: boolean;
  }>(),
  {
    highlighted: false,
    hasWcagWarning: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const draft = ref(props.modelValue);
const isFocused = ref(false);
const invalidNotice = ref<string | null>(null);
const textInputRef = ref<HTMLInputElement | null>(null);
const cardRef = ref<HTMLDivElement | null>(null);
const swatchRef = ref<HTMLLabelElement | null>(null);
const motionCtx = createMotionContext();
let invalidTimer: ReturnType<typeof setTimeout> | null = null;
let pickerRafId: number | null = null;
let pendingPickerHex: string | null = null;

function cancelPickerFrame(): void {
  if (pickerRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(pickerRafId);
  }
  pickerRafId = null;
  pendingPickerHex = null;
}

function clearInvalidTimer(): void {
  if (invalidTimer !== null) {
    clearTimeout(invalidTimer);
    invalidTimer = null;
  }
}

function showInvalidNotice(): void {
  clearInvalidTimer();
  invalidNotice.value = '已還原：請輸入 3 或 6 碼色碼';
  invalidTimer = setTimeout(() => {
    invalidNotice.value = null;
    invalidTimer = null;
  }, 2000);
}

watch(
  () => props.modelValue,
  (nextValue) => {
    clearInvalidTimer();
    invalidNotice.value = null;
    if (!isFocused.value) {
      draft.value = nextValue;
    }
  },
);

watch(
  () => props.highlighted,
  (isHighlighted, wasHighlighted) => {
    if (isHighlighted && !wasHighlighted) {
      motionCtx.revert();
      motionCtx.add(() => {
        animateSwatchFlash(cardRef.value, swatchRef.value);
      });
    }
  },
);

onBeforeUnmount(() => {
  clearInvalidTimer();
  cancelPickerFrame();
  motionCtx.revert();
  if (cardRef.value) {
    cardRef.value.querySelectorAll('[data-motion-temp]').forEach((node) => node.remove());
  }
});

function handlePickerInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const normalized = normalizeHexColor(target.value);
  if (!normalized) {
    return;
  }
  clearInvalidTimer();
  invalidNotice.value = null;
  draft.value = normalized;

  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    emit('update:modelValue', normalized);
    return;
  }

  if (pickerRafId === null) {
    emit('update:modelValue', normalized);
    pickerRafId = window.requestAnimationFrame(() => {
      pickerRafId = null;
      const queued = pendingPickerHex;
      pendingPickerHex = null;
      if (queued) {
        emit('update:modelValue', queued);
      }
    });
    return;
  }

  pendingPickerHex = normalized;
}

function handleTextFocus(): void {
  isFocused.value = true;
  textInputRef.value?.select();
}

function handleTextInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  draft.value = target.value;
  const normalized = normalizeFullHexColor(target.value);
  if (normalized) {
    clearInvalidTimer();
    invalidNotice.value = null;
    emit('update:modelValue', normalized);
  }
}

function commitDraft(): void {
  const normalized = normalizeHexColor(draft.value);
  if (normalized) {
    clearInvalidTimer();
    invalidNotice.value = null;
    draft.value = normalized;
    emit('update:modelValue', normalized);
    return;
  }
  draft.value = props.modelValue;
  showInvalidNotice();
}

function handleTextBlur(): void {
  isFocused.value = false;
  commitDraft();
}

function handleEnter(): void {
  commitDraft();
}

function handleEscape(): void {
  clearInvalidTimer();
  invalidNotice.value = null;
  draft.value = props.modelValue;
  textInputRef.value?.blur();
}
</script>

<template>
  <div
    ref="cardRef"
    class="relative overflow-hidden border bg-white transition-colors dark:bg-gorilla-recess"
    :class="
      props.highlighted
        ? 'border-zinc-900 bg-amber-50/40 ring-2 ring-zinc-900/25 dark:border-lava dark:bg-lava/15 dark:ring-lava/35'
        : 'border-zinc-300 focus-within:border-zinc-900 hover:border-zinc-500 dark:border-gorilla-border dark:focus-within:border-lava dark:hover:border-gorilla-border-strong'
    "
  >
    <label
      :for="`${id}-hex`"
      class="flex items-center justify-between gap-1 border-b border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:border-gorilla-divider dark:text-zinc-200"
    >
      <span class="truncate">{{ label }}</span>
      <span
        v-if="props.hasWcagWarning"
        class="h-2 w-2 shrink-0 rounded-full bg-red-600 dark:bg-red-500"
        title="目前涉及對比度未通過項目"
      >
        <span class="sr-only">對比度未通過</span>
      </span>
    </label>
    <div
      class="flex items-center gap-2 px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-zinc-900 focus-within:ring-offset-1 dark:focus-within:ring-lava dark:focus-within:ring-offset-gorilla"
    >
      <label
        ref="swatchRef"
        :for="`${id}-picker`"
        class="relative block h-8 w-8 shrink-0 cursor-pointer border border-zinc-400 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-900 has-[:focus-visible]:ring-offset-1 lg:h-7 lg:w-7 dark:border-gorilla-border-strong dark:has-[:focus-visible]:ring-lava dark:has-[:focus-visible]:ring-offset-gorilla"
        :style="{ backgroundColor: modelValue }"
        :title="`選擇${label}`"
      >
        <input
          :id="`${id}-picker`"
          type="color"
          :value="modelValue"
          :aria-label="`${label}選色器`"
          class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          @input="handlePickerInput"
        />
      </label>
      <input
        :id="`${id}-hex`"
        ref="textInputRef"
        type="text"
        :value="draft"
        maxlength="16"
        spellcheck="false"
        autocomplete="off"
        autocapitalize="characters"
        class="w-full min-w-0 bg-transparent font-mono text-base text-zinc-900 uppercase tabular-nums outline-none lg:text-[13px] dark:text-zinc-100"
        @focus="handleTextFocus"
        @input="handleTextInput"
        @blur="handleTextBlur"
        @keydown.enter="handleEnter"
        @keydown.escape.stop="handleEscape"
      />
    </div>
    <p
      v-if="invalidNotice"
      data-testid="hex-invalid-notice"
      role="status"
      class="border-t border-red-200 bg-red-50 px-2.5 py-1 text-[11px] leading-snug text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
    >
      {{ invalidNotice }}
    </p>
  </div>
</template>
