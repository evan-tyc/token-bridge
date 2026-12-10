<script setup lang="ts">
import { Monitor, Smartphone } from 'lucide-vue-next';
import { ref } from 'vue';
import PreviewEventCard from '@/components/preview/PreviewEventCard.vue';
import PreviewMiniForm from '@/components/preview/PreviewMiniForm.vue';
import PreviewNavbar from '@/components/preview/PreviewNavbar.vue';
import PreviewStatusBanners from '@/components/preview/PreviewStatusBanners.vue';
import { useTokenStore } from '@/stores/useTokenStore';
import type { ViewportPreview } from '@/types/tokens';

const VIEWPORT_OPTIONS: ReadonlyArray<{
  id: ViewportPreview;
  label: string;
  icon: typeof Monitor;
}> = [
  { id: 'desktop', label: '桌機', icon: Monitor },
  { id: 'mobile', label: '手機 375px', icon: Smartphone },
];

const tokenStore = useTokenStore();
const viewport = ref<ViewportPreview>('desktop');
const optionRefs = ref<Array<HTMLButtonElement | null>>([]);

function setOptionRef(index: number, el: unknown): void {
  optionRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function selectViewport(next: ViewportPreview, focusIndex?: number): void {
  viewport.value = next;
  if (focusIndex !== undefined) {
    optionRefs.value[focusIndex]?.focus();
  }
}

function handleViewportKeydown(event: KeyboardEvent, currentIndex: number): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
    return;
  }
  event.preventDefault();
  const nextIndex = currentIndex === 0 ? 1 : 0;
  const nextOption = VIEWPORT_OPTIONS[nextIndex];
  if (nextOption) {
    selectViewport(nextOption.id, nextIndex);
  }
}
</script>

<template>
  <div class="flex min-h-full flex-col">
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900 bg-white px-4 py-2 lg:px-6"
    >
      <div class="flex items-center gap-2">
        <span class="hidden font-mono text-[11px] font-medium text-zinc-700 lg:inline">
          即時預覽 · {{ viewport === 'desktop' ? '桌機 100%' : '手機 375px' }}
        </span>
        <span class="font-mono text-[11px] font-medium text-zinc-700 lg:hidden">即時預覽</span>
      </div>

      <div
        role="radiogroup"
        aria-label="預覽視角切換"
        class="hidden border border-zinc-900 bg-white lg:inline-flex"
      >
        <button
          v-for="(option, index) in VIEWPORT_OPTIONS"
          :key="option.id"
          :ref="(el) => setOptionRef(index, el)"
          type="button"
          role="radio"
          :data-testid="`viewport-option-${option.id}`"
          :aria-checked="viewport === option.id"
          :tabindex="viewport === option.id ? 0 : -1"
          class="inline-flex cursor-pointer items-center gap-1.5 px-3 py-1 font-mono text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900"
          :class="[
            index > 0 ? 'border-l border-zinc-900' : '',
            viewport === option.id
              ? 'bg-zinc-900 text-white focus-visible:outline-white'
              : 'bg-white text-zinc-700 hover:bg-zinc-100',
          ]"
          @click="selectViewport(option.id)"
          @keydown="handleViewportKeydown($event, index)"
        >
          <component :is="option.icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{{ option.label }}</span>
        </button>
      </div>

      <p data-testid="viewport-narrow-hint" class="text-[11px] text-zinc-600 lg:hidden">
        於較寬螢幕開啟可切換桌機／手機雙視角
      </p>
    </div>

    <div class="workbench-dot-grid flex-1 p-3 sm:p-4 lg:p-6 xl:p-8">
      <div
        data-testid="preview-viewport-frame"
        :data-viewport="viewport"
        class="@container mx-auto w-full overflow-hidden border border-zinc-900 shadow-xs transition-[max-width] duration-200"
        :class="viewport === 'mobile' ? 'lg:max-w-[375px]' : 'max-w-4xl'"
        :style="[
          tokenStore.previewCssVars,
          {
            fontSize: 'var(--preview-text-base)',
            backgroundColor: 'var(--preview-background)',
            color: 'var(--preview-text-primary)',
          },
        ]"
      >
        <PreviewNavbar />

        <div class="space-y-4 p-4 @lg:space-y-5 @lg:p-6">
          <PreviewEventCard />
          <PreviewMiniForm />
          <PreviewStatusBanners />
        </div>
      </div>
    </div>
  </div>
</template>
