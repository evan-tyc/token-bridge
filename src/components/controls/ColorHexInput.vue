<script setup lang="ts">
import { ref, watch } from 'vue';
import { normalizeFullHexColor, normalizeHexColor } from '@/utils/color';

const props = defineProps<{
  id: string;
  label: string;
  modelValue: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const draft = ref(props.modelValue);
const isFocused = ref(false);
const textInputRef = ref<HTMLInputElement | null>(null);

watch(
  () => props.modelValue,
  (nextValue) => {
    if (!isFocused.value) {
      draft.value = nextValue;
    }
  },
);

function handlePickerInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const normalized = normalizeHexColor(target.value);
  if (!normalized) {
    return;
  }
  draft.value = normalized;
  emit('update:modelValue', normalized);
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
    emit('update:modelValue', normalized);
  }
}

function commitDraft(): void {
  const normalized = normalizeHexColor(draft.value);
  if (normalized) {
    draft.value = normalized;
    emit('update:modelValue', normalized);
    return;
  }
  draft.value = props.modelValue;
}

function handleTextBlur(): void {
  isFocused.value = false;
  commitDraft();
}

function handleEnter(): void {
  commitDraft();
}
</script>

<template>
  <div class="border border-zinc-900 bg-white">
    <label
      :for="`${id}-hex`"
      class="block border-b border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700"
    >
      {{ label }}
    </label>
    <div
      class="flex items-center gap-2 px-2 py-1.5 focus-within:ring-2 focus-within:ring-zinc-900 focus-within:ring-offset-1"
    >
      <label
        :for="`${id}-picker`"
        class="relative block h-6 w-6 shrink-0 cursor-pointer border border-zinc-900"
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
        maxlength="10"
        spellcheck="false"
        autocomplete="off"
        autocapitalize="characters"
        class="w-full min-w-0 bg-transparent font-mono text-xs text-zinc-900 uppercase tabular-nums outline-none"
        @focus="handleTextFocus"
        @input="handleTextInput"
        @blur="handleTextBlur"
        @keydown.enter="handleEnter"
      />
    </div>
  </div>
</template>
