<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import {
  resolveFontOption,
  resolveShadowOption,
  resolveSpacingOption,
  TOKEN_FONT_OPTIONS,
  TOKEN_SHADOW_OPTIONS,
  TOKEN_SPACING_OPTIONS,
} from '@/constants/tokens';
import { useTokenStore } from '@/stores/useTokenStore';
import type { TokenFontFamilyId, TokenShadowElevation, TokenSpacingDensity } from '@/types/tokens';

const props = withDefaults(
  defineProps<{
    idPrefix?: string;
    stepNumber?: string;
  }>(),
  {
    idPrefix: '',
    stepNumber: '04',
  },
);

const tokenStore = useTokenStore();
const isOpen = ref(false);

const fontRefs = ref<Array<HTMLButtonElement | null>>([]);
const spacingRefs = ref<Array<HTMLButtonElement | null>>([]);
const shadowRefs = ref<Array<HTMLButtonElement | null>>([]);

function scopedId(base: string): string {
  return props.idPrefix ? `${props.idPrefix}-${base}` : base;
}

const collapsedSummary = computed(() => {
  const font = resolveFontOption(tokenStore.tokens.fontFamily).shortLabel;
  const spacing = resolveSpacingOption(tokenStore.tokens.spacingDensity).label;
  const shadow = resolveShadowOption(tokenStore.tokens.shadowElevation).label;
  return `${font} · ${spacing} · ${shadow}`;
});

function setButtonRef(target: Array<HTMLButtonElement | null>, index: number, el: unknown): void {
  target[index] = el instanceof HTMLButtonElement ? el : null;
}

function handleRadioGroupKeydown<T extends string>(
  event: KeyboardEvent,
  currentIndex: number,
  options: ReadonlyArray<{ id: T }>,
  buttonRefs: Array<HTMLButtonElement | null>,
  onSelect: (value: T) => void,
): void {
  const count = options.length;
  if (count === 0) {
    return;
  }

  let nextIndex: number | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (currentIndex + 1) % count;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (currentIndex - 1 + count) % count;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = count - 1;
  }

  if (nextIndex === null) {
    return;
  }

  const nextOption = options[nextIndex];
  if (!nextOption) {
    return;
  }

  event.preventDefault();
  onSelect(nextOption.id);
  buttonRefs[nextIndex]?.focus();
}

function selectFont(value: TokenFontFamilyId): void {
  tokenStore.setFontFamily(value);
}

function selectSpacing(value: TokenSpacingDensity): void {
  tokenStore.setSpacingDensity(value);
}

function selectShadow(value: TokenShadowElevation): void {
  tokenStore.setShadowElevation(value);
}
</script>

<template>
  <section :aria-labelledby="scopedId('section-advanced-heading')" class="px-4 py-3">
    <button
      type="button"
      data-testid="advanced-tokens-toggle"
      :aria-expanded="isOpen"
      :aria-controls="scopedId('advanced-tokens-body')"
      class="flex w-full cursor-pointer items-center justify-between gap-2 py-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
      @click="isOpen = !isOpen"
    >
      <span class="flex min-w-0 items-center gap-2">
        <span class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white">
          {{ props.stepNumber }}
        </span>
        <h2
          :id="scopedId('section-advanced-heading')"
          class="text-sm font-semibold tracking-wide text-zinc-900"
        >
          進階 Token
        </h2>
      </span>

      <span class="flex min-w-0 items-center gap-1.5">
        <span
          v-if="!isOpen"
          data-testid="advanced-tokens-summary"
          class="truncate font-mono text-[11px] text-zinc-500"
        >
          {{ collapsedSummary }}
        </span>
        <ChevronDown
          class="h-4 w-4 shrink-0 text-zinc-600 transition-transform motion-reduce:transition-none"
          :class="isOpen ? 'rotate-180' : ''"
          aria-hidden="true"
        />
      </span>
    </button>

    <div
      v-if="isOpen"
      :id="scopedId('advanced-tokens-body')"
      data-testid="advanced-tokens-body"
      class="mt-3 space-y-3"
    >
      <div class="space-y-2 border border-zinc-300 bg-white px-3 py-2.5">
        <div class="flex items-center justify-between gap-2">
          <span :id="scopedId('advanced-font-label')" class="text-[13px] font-medium text-zinc-900">
            預覽字體
          </span>
          <span class="font-mono text-[11px] text-zinc-500">FONT</span>
        </div>

        <div
          role="radiogroup"
          :aria-labelledby="scopedId('advanced-font-label')"
          class="grid grid-cols-2 gap-1.5"
        >
          <button
            v-for="(option, index) in TOKEN_FONT_OPTIONS"
            :key="option.id"
            :ref="(el) => setButtonRef(fontRefs, index, el)"
            type="button"
            role="radio"
            :data-testid="`advanced-font-option-${option.id}`"
            :aria-checked="tokenStore.tokens.fontFamily === option.id"
            :tabindex="tokenStore.tokens.fontFamily === option.id ? 0 : -1"
            :title="option.label"
            class="flex min-h-10 cursor-pointer flex-col items-start justify-center border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900"
            :class="
              tokenStore.tokens.fontFamily === option.id
                ? 'border-zinc-900 bg-zinc-900 text-white focus-visible:outline-white'
                : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100'
            "
            @click="selectFont(option.id)"
            @keydown="
              handleRadioGroupKeydown($event, index, TOKEN_FONT_OPTIONS, fontRefs, selectFont)
            "
          >
            <span class="text-xs leading-tight font-semibold">{{ option.shortLabel }}</span>
            <span
              class="mt-0.5 truncate font-mono text-[10px] leading-tight"
              :class="
                tokenStore.tokens.fontFamily === option.id ? 'text-zinc-300' : 'text-zinc-500'
              "
            >
              {{ option.label }}
            </span>
          </button>
        </div>
      </div>

      <div class="space-y-2 border border-zinc-300 bg-white px-3 py-2.5">
        <div class="flex items-center justify-between gap-2">
          <span
            :id="scopedId('advanced-spacing-label')"
            class="text-[13px] font-medium text-zinc-900"
          >
            間距密度
          </span>
          <span class="font-mono text-[11px] text-zinc-500 tabular-nums">
            {{ resolveSpacingOption(tokenStore.tokens.spacingDensity).unitPx }}px / unit
          </span>
        </div>

        <div
          role="radiogroup"
          :aria-labelledby="scopedId('advanced-spacing-label')"
          class="grid grid-cols-3 border border-zinc-300 bg-white"
        >
          <button
            v-for="(option, index) in TOKEN_SPACING_OPTIONS"
            :key="option.id"
            :ref="(el) => setButtonRef(spacingRefs, index, el)"
            type="button"
            role="radio"
            :data-testid="`advanced-spacing-option-${option.id}`"
            :aria-checked="tokenStore.tokens.spacingDensity === option.id"
            :tabindex="tokenStore.tokens.spacingDensity === option.id ? 0 : -1"
            class="flex min-h-10 cursor-pointer flex-col items-center justify-center px-2 py-1 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900"
            :class="[
              index > 0 ? 'border-l border-zinc-300' : '',
              tokenStore.tokens.spacingDensity === option.id
                ? 'bg-zinc-900 text-white focus-visible:outline-white'
                : 'bg-white text-zinc-800 hover:bg-zinc-100',
            ]"
            @click="selectSpacing(option.id)"
            @keydown="
              handleRadioGroupKeydown(
                $event,
                index,
                TOKEN_SPACING_OPTIONS,
                spacingRefs,
                selectSpacing,
              )
            "
          >
            <span class="text-xs font-medium">{{ option.label }}</span>
            <span
              class="font-mono text-[10px] tabular-nums"
              :class="
                tokenStore.tokens.spacingDensity === option.id ? 'text-zinc-300' : 'text-zinc-500'
              "
            >
              {{ option.scale }}x
            </span>
          </button>
        </div>
      </div>

      <div class="space-y-2 border border-zinc-300 bg-white px-3 py-2.5">
        <div class="flex items-center justify-between gap-2">
          <span
            :id="scopedId('advanced-shadow-label')"
            class="text-[13px] font-medium text-zinc-900"
          >
            陰影強度
          </span>
          <span class="font-mono text-[11px] text-zinc-500">ELEVATION</span>
        </div>

        <div
          role="radiogroup"
          :aria-labelledby="scopedId('advanced-shadow-label')"
          class="grid grid-cols-3 border border-zinc-300 bg-white"
        >
          <button
            v-for="(option, index) in TOKEN_SHADOW_OPTIONS"
            :key="option.id"
            :ref="(el) => setButtonRef(shadowRefs, index, el)"
            type="button"
            role="radio"
            :data-testid="`advanced-shadow-option-${option.id}`"
            :aria-checked="tokenStore.tokens.shadowElevation === option.id"
            :tabindex="tokenStore.tokens.shadowElevation === option.id ? 0 : -1"
            class="min-h-10 cursor-pointer px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900"
            :class="[
              index > 0 ? 'border-l border-zinc-300' : '',
              tokenStore.tokens.shadowElevation === option.id
                ? 'bg-zinc-900 text-white focus-visible:outline-white'
                : 'bg-white text-zinc-800 hover:bg-zinc-100',
            ]"
            @click="selectShadow(option.id)"
            @keydown="
              handleRadioGroupKeydown($event, index, TOKEN_SHADOW_OPTIONS, shadowRefs, selectShadow)
            "
          >
            {{ option.label }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
