<script setup lang="ts">
import { AlertTriangle } from 'lucide-vue-next';
import { Motion } from 'motion-v';
import { ref, useId } from 'vue';
import {
  resolveSpacingOption,
  TOKEN_FONT_OPTIONS,
  TOKEN_SHADOW_OPTIONS,
  TOKEN_SPACING_OPTIONS,
} from '@/constants/tokens';
import { useTokenStore } from '@/stores/useTokenStore';
import type { TokenFontFamilyId, TokenShadowElevation, TokenSpacingDensity } from '@/types/tokens';
import { SPRING_SEGMENT } from '@/utils/motion';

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

const fontRefs = ref<Array<HTMLButtonElement | null>>([]);
const spacingRefs = ref<Array<HTMLButtonElement | null>>([]);
const shadowRefs = ref<Array<HTMLButtonElement | null>>([]);
const instanceUid = useId();
const fontPillLayoutId = `advanced-font-pill-${instanceUid}`;
const spacingPillLayoutId = `advanced-spacing-pill-${instanceUid}`;
const shadowPillLayoutId = `advanced-shadow-pill-${instanceUid}`;

function scopedId(base: string): string {
  return props.idPrefix ? `${props.idPrefix}-${base}` : base;
}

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
  <section :aria-labelledby="scopedId('section-advanced-heading')" class="px-4 pt-3.5 pb-5">
    <div class="mb-2.5 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span
          class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white dark:bg-lava dark:text-lava-ink"
        >
          {{ props.stepNumber }}
        </span>
        <h2
          :id="scopedId('section-advanced-heading')"
          class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
        >
          風格與材質
        </h2>
      </div>
      <span class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted">STYLE</span>
    </div>

    <div
      :id="scopedId('advanced-tokens-body')"
      data-testid="advanced-tokens-body"
      class="space-y-3"
    >
      <div
        class="space-y-2 border border-zinc-300 bg-white px-3 py-2.5 dark:border-gorilla-border dark:bg-gorilla-recess"
      >
        <div class="flex items-center justify-between gap-2">
          <span
            :id="scopedId('advanced-font-label')"
            class="text-[13px] font-medium text-zinc-900 dark:text-zinc-100"
          >
            預覽字體
          </span>
          <span class="font-mono text-[11px] text-zinc-500 dark:text-gorilla-muted">FONT</span>
        </div>

        <div
          role="radiogroup"
          :aria-labelledby="scopedId('advanced-font-label')"
          class="isolate grid grid-cols-2 gap-1.5"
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
            class="relative flex min-h-10 cursor-pointer flex-col items-start justify-center border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
            :class="
              tokenStore.tokens.fontFamily === option.id
                ? 'border-zinc-900 bg-transparent text-white focus-visible:outline-white dark:border-lava dark:text-lava-ink dark:focus-visible:outline-lava-ink'
                : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100/80 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-200 dark:hover:bg-gorilla-hover/80'
            "
            @click="selectFont(option.id)"
            @keydown="
              handleRadioGroupKeydown($event, index, TOKEN_FONT_OPTIONS, fontRefs, selectFont)
            "
          >
            <Motion
              v-if="tokenStore.tokens.fontFamily === option.id"
              as="span"
              :layout-id="fontPillLayoutId"
              :transition="SPRING_SEGMENT"
              data-testid="segmented-active-pill"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
            />
            <span class="relative z-10 flex w-full flex-col items-start">
              <span class="text-xs leading-tight font-semibold">{{ option.shortLabel }}</span>
              <span
                class="mt-0.5 max-w-full truncate font-mono text-[10px] leading-tight"
                :class="
                  tokenStore.tokens.fontFamily === option.id
                    ? 'text-zinc-300 dark:text-lava-ink/75'
                    : 'text-zinc-500 dark:text-gorilla-muted'
                "
              >
                {{ option.label }}
              </span>
            </span>
          </button>
        </div>
      </div>

      <div
        class="space-y-2 border border-zinc-300 bg-white px-3 py-2.5 dark:border-gorilla-border dark:bg-gorilla-recess"
      >
        <div class="flex items-center justify-between gap-2">
          <span
            :id="scopedId('advanced-spacing-label')"
            class="text-[13px] font-medium text-zinc-900 dark:text-zinc-100"
          >
            間距密度
          </span>
          <span class="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-gorilla-muted">
            {{ resolveSpacingOption(tokenStore.tokens.spacingDensity).unitPx }}px / unit
          </span>
        </div>

        <div
          role="radiogroup"
          :aria-labelledby="scopedId('advanced-spacing-label')"
          class="isolate grid grid-cols-3 border border-zinc-300 bg-white dark:border-gorilla-border-strong dark:bg-gorilla"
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
            class="relative flex min-h-10 cursor-pointer flex-col items-center justify-center overflow-hidden px-2 py-1 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
            :class="[
              index > 0 ? 'border-l border-zinc-300 dark:border-gorilla-border-strong' : '',
              tokenStore.tokens.spacingDensity === option.id
                ? 'text-white focus-visible:outline-white dark:text-lava-ink dark:focus-visible:outline-lava-ink'
                : 'text-zinc-800 hover:bg-zinc-100/80 dark:text-zinc-200 dark:hover:bg-gorilla-hover/80',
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
            <Motion
              v-if="tokenStore.tokens.spacingDensity === option.id"
              as="span"
              :layout-id="spacingPillLayoutId"
              :transition="SPRING_SEGMENT"
              data-testid="segmented-active-pill"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
            />
            <span class="relative z-10 flex flex-col items-center">
              <span class="text-xs font-medium">{{ option.label }}</span>
              <span
                class="font-mono text-[10px] tabular-nums"
                :class="
                  tokenStore.tokens.spacingDensity === option.id
                    ? 'text-zinc-300 dark:text-lava-ink/75'
                    : 'text-zinc-500 dark:text-gorilla-muted'
                "
              >
                {{ option.scale }}x
              </span>
            </span>
          </button>
        </div>
      </div>

      <div
        class="space-y-2 border border-zinc-300 bg-white px-3 py-2.5 dark:border-gorilla-border dark:bg-gorilla-recess"
      >
        <div class="flex items-center justify-between gap-2">
          <span
            :id="scopedId('advanced-shadow-label')"
            class="text-[13px] font-medium text-zinc-900 dark:text-zinc-100"
          >
            表面材質
          </span>
          <span class="font-mono text-[11px] text-zinc-500 dark:text-gorilla-muted">SURFACE</span>
        </div>

        <div
          role="radiogroup"
          :aria-labelledby="scopedId('advanced-shadow-label')"
          class="isolate grid grid-cols-3 border border-zinc-300 bg-white dark:border-gorilla-border-strong dark:bg-gorilla"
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
            class="relative flex min-h-11 cursor-pointer flex-col items-center justify-center overflow-hidden px-1.5 py-1 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
            :class="[
              index > 0 ? 'border-l border-zinc-300 dark:border-gorilla-border-strong' : '',
              tokenStore.tokens.shadowElevation === option.id
                ? 'text-white focus-visible:outline-white dark:text-lava-ink dark:focus-visible:outline-lava-ink'
                : 'text-zinc-800 hover:bg-zinc-100/80 dark:text-zinc-200 dark:hover:bg-gorilla-hover/80',
            ]"
            @click="selectShadow(option.id)"
            @keydown="
              handleRadioGroupKeydown($event, index, TOKEN_SHADOW_OPTIONS, shadowRefs, selectShadow)
            "
          >
            <Motion
              v-if="tokenStore.tokens.shadowElevation === option.id"
              as="span"
              :layout-id="shadowPillLayoutId"
              :transition="SPRING_SEGMENT"
              data-testid="segmented-active-pill"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
            />
            <span class="relative z-10 flex flex-col items-center">
              <span class="text-xs font-medium">{{ option.label }}</span>
              <span
                class="mt-0.5 text-[10px] leading-tight"
                :class="
                  tokenStore.tokens.shadowElevation === option.id
                    ? 'text-zinc-300 dark:text-lava-ink/80'
                    : 'text-zinc-500 dark:text-gorilla-muted'
                "
              >
                {{ option.shortHint }}
              </span>
            </span>
          </button>
        </div>

        <div
          v-if="tokenStore.surfaceSeparationWarning"
          data-testid="surface-separation-warning"
          role="note"
          class="space-y-2 border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100"
        >
          <p class="flex items-start gap-1.5 leading-relaxed">
            <AlertTriangle
              class="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>{{ tokenStore.surfaceSeparationWarning.reason }}</span>
          </p>
          <button
            type="button"
            data-testid="surface-separation-fix-btn"
            class="inline-flex cursor-pointer items-center border border-amber-800 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-950 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-amber-400/60 dark:bg-gorilla dark:text-amber-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
            @click="selectShadow('flat')"
          >
            切換為線框
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
