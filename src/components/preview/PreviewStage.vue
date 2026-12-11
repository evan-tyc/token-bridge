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
  { id: 'mobile', label: '手機', icon: Smartphone },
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
  <div class="flex min-h-0 flex-1 flex-col">
    <div
      class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-900 bg-white px-4 py-2 lg:px-6"
    >
      <div class="flex items-center gap-2">
        <span class="hidden font-mono text-xs font-medium text-zinc-700 lg:inline">
          即時預覽 · {{ viewport === 'desktop' ? '桌機寬幅' : '手機 375px' }}
        </span>
        <span class="font-mono text-xs font-medium text-zinc-700 lg:hidden">即時預覽</span>
      </div>

      <div
        role="radiogroup"
        aria-label="預覽視角切換"
        class="hidden min-w-[168px] grid-cols-2 border border-zinc-900 bg-white lg:grid"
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
          class="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 px-3 py-1.5 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900"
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

      <p data-testid="viewport-narrow-hint" class="text-xs text-zinc-600 lg:hidden">
        於較寬螢幕開啟可切換桌機／手機雙視角
      </p>
    </div>

    <div
      class="workbench-dot-grid min-h-0 flex-1 p-3 sm:p-4 lg:flex lg:flex-col lg:items-center lg:overflow-y-auto lg:overscroll-contain lg:p-5 xl:p-7"
      :class="viewport === 'mobile' ? 'lg:justify-center lg:overflow-hidden' : ''"
    >
      <h2 class="sr-only">即時介面預覽</h2>

      <div
        data-testid="preview-viewport-frame"
        :data-viewport="viewport"
        class="@container mx-auto flex w-full flex-col overflow-hidden border border-zinc-900/25 shadow-md ring-1 ring-zinc-900/10 transition-[max-width] duration-200 motion-reduce:transition-none"
        :class="
          viewport === 'mobile'
            ? 'preview-mobile-device-shell lg:max-w-[375px] lg:rounded-[18px] lg:border-[6px] lg:border-zinc-900 lg:shadow-xl'
            : 'max-w-4xl'
        "
        :style="[
          tokenStore.previewCssVars,
          tokenStore.previewSurfaceSemanticVars,
          {
            fontSize: 'var(--preview-text-base)',
            backgroundColor: 'var(--preview-background)',
            color: 'var(--preview-text-primary)',
          },
        ]"
      >
        <div
          data-testid="preview-demo-chrome"
          class="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100 px-3 py-2 text-xs text-zinc-700"
          style="font-size: 12px"
        >
          <div class="flex shrink-0 items-center gap-1.5" aria-hidden="true">
            <span class="h-2.5 w-2.5 rounded-full bg-zinc-300" />
            <span class="h-2.5 w-2.5 rounded-full bg-zinc-300" />
            <span class="h-2.5 w-2.5 rounded-full bg-zinc-300" />
          </div>

          <div
            class="min-w-0 truncate border border-zinc-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-600"
          >
            <span class="hidden @lg:inline">示範預覽 · 虛構公部門介面（非官方網站）</span>
            <span class="@lg:hidden">示範預覽 · 虛構介面（非官網）</span>
          </div>

          <span class="shrink-0 font-mono text-[11px] font-medium text-zinc-500 tabular-nums">
            {{ viewport === 'mobile' ? '375px' : '寬幅' }}
          </span>
        </div>

        <div
          class="min-h-0 flex-1"
          :class="viewport === 'mobile' ? 'lg:overflow-y-auto lg:overscroll-contain' : ''"
        >
          <PreviewNavbar />

          <div class="space-y-4 p-4 @lg:space-y-5 @lg:p-6">
            <div data-testid="preview-bg-header">
              <p
                class="text-[1.125em] leading-[1.35] font-bold tracking-tight"
                style="color: var(--preview-text-primary)"
              >
                創業補助與線上申辦專區
              </p>
              <p class="mt-1 text-[0.875em] leading-[1.5]" style="color: var(--preview-text-muted)">
                瀏覽最新徵件公告、確認申請聯絡方式並追蹤案件審查狀態。
              </p>
            </div>

            <div class="grid grid-cols-1 gap-4 @lg:gap-5 @2xl:grid-cols-12 @2xl:items-start">
              <div class="@2xl:col-span-7">
                <PreviewEventCard />
              </div>
              <div class="@2xl:col-span-5">
                <PreviewMiniForm />
              </div>
            </div>

            <PreviewStatusBanners />

            <footer
              data-testid="preview-bg-footer"
              class="border-t pt-3 text-[0.8125em] leading-[1.5]"
              style="
                border-color: color-mix(in srgb, var(--preview-text-muted) 20%, transparent);
                color: var(--preview-text-muted);
              "
            >
              臺中市政府青年局 · 服務時間 週一至週五 08:30–17:30
            </footer>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
