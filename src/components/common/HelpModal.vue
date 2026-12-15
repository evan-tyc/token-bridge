<script setup lang="ts">
import { Compass, X } from 'lucide-vue-next';
import { AnimatePresence, Motion } from 'motion-v';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  SPRING_SNAPPY,
  animateModalContentStagger,
  createMotionContext,
  resolveElement,
} from '@/utils/motion';
import { acquireBodyScrollLock } from '@/utils/scroll';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  'start-tour': [];
}>();

const FOCUSABLE_SELECTOR = [
  'button:not([disabled]):not([tabindex="-1"])',
  '[href]:not([tabindex="-1"])',
  'input:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const QUICK_START_STEPS: ReadonlyArray<{
  step: string;
  title: string;
  description: string;
}> = [
  {
    step: 'STEP 1',
    title: '套用起手風格與材質',
    description:
      '於左欄或手機版「調色與檢核」切換 4 組起手風格、微調 6 色與圓角字級，並於「04 風格與材質」調整字體、間距與表面材質，或於「配色書籤」儲存多組方案比對。',
  },
  {
    step: 'STEP 2',
    title: '確認無障礙與深色外殼',
    description:
      '依 5 組 WCAG 紅綠燈驗證對比度並一鍵修正，可展開「無障礙模擬」檢視色弱與縮放，或點擊頂部主題鈕切換深色工作台輔助校準深色系配色。',
  },
  {
    step: 'STEP 3',
    title: '複製連結或匯出檔案',
    description:
      '點擊「匯出／分享」複製免登入配色連結，或複製／下載 13 項標準變數（:root、Tailwind v4 @theme、Figma W3C JSON 與 Stitch DESIGN.md）。',
  },
];

const WCAG_LEGEND_ITEMS: ReadonlyArray<{
  badge: string;
  threshold: string;
  description: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    badge: 'AAA',
    threshold: '>= 7.0:1',
    description: '高對比標準，適合長文與小字閱讀。',
    dotClass: 'bg-emerald-700 dark:bg-emerald-500',
    badgeClass:
      'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-200',
  },
  {
    badge: 'AA',
    threshold: '>= 4.5:1',
    description: '通過台灣無障礙網頁 2.1 AA 最低對比門檻。',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    badgeClass:
      'border-emerald-300 bg-emerald-50/60 text-emerald-800 dark:border-emerald-700/80 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  {
    badge: '未通過',
    threshold: '< 4.5:1',
    description: '對比度不足，相關色塊會亮紅點並提供修正選項。',
    dotClass: 'bg-red-600 dark:bg-red-500',
    badgeClass: 'border-red-700 bg-red-700 text-white dark:border-red-500 dark:bg-red-600',
  },
];

const AUTO_FIX_RULES: ReadonlyArray<{
  title: string;
  detail: string;
}> = [
  {
    title: 'OKLCH 智慧調色',
    detail: '鎖定色相與彩度僅調整明度並收斂至 sRGB 色域，同時滿足頁面底色與卡片底色皆達 >= 4.5:1。',
  },
  {
    title: '主色按鈕深／淺字',
    detail: '主色按鈕未達標時優先試算切換白字／深字以保留品牌主色；若皆不足才建議調整主色明度。',
  },
  {
    title: '雙底色衝突雙方案',
    detail:
      '當頁底與卡片底色明暗相反導致單一文字色無法兼顧時，提供「改為淺底／改為深底」同步收斂，且所有修正皆可單步復原。',
  },
];

const KEYBOARD_SHORTCUTS: ReadonlyArray<{
  keys: readonly string[];
  description: string;
}> = [
  {
    keys: ['?'],
    description: '開啟使用說明與快捷鍵面板（非文字輸入框狀態）',
  },
  {
    keys: ['Ctrl + Z', '⌘ + Z'],
    description: '復原上一步（最多 30 步，非文字輸入框狀態）',
  },
  {
    keys: ['Ctrl + Shift + Z', '⌘ + Shift + Z', 'Ctrl + Y'],
    description: '重做已復原步驟',
  },
  {
    keys: ['Esc'],
    description: '關閉目前彈窗、手機抽屜、無障礙模擬列，或還原色碼輸入框',
  },
  {
    keys: ['Tab', 'Shift + Tab'],
    description: '在控制項與彈窗焦點間循環移動',
  },
  {
    keys: ['←', '→', 'Home', 'End'],
    description: '切換控制頁籤、基準字級、風格與材質、無障礙模擬、預覽視角與匯出格式分頁',
  },
  {
    keys: ['Enter'],
    description: '於 Hex 色碼輸入框確認並套用色碼（支援 3 碼或 6 碼）',
  },
];

const dialogRef = ref<unknown>(null);
const closeButtonRef = ref<HTMLButtonElement | null>(null);
const bodyRef = ref<HTMLDivElement | null>(null);

const motionCtx = createMotionContext();
let previousFocused: HTMLElement | null = null;
let releaseScrollLock: (() => void) | null = null;
let isKeydownBound = false;

function getFocusableElements(): HTMLElement[] {
  const dialogEl = resolveElement(dialogRef.value);
  if (!dialogEl) {
    return [];
  }
  return Array.from(dialogEl.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && el.tabIndex >= 0,
  );
}

function handleWindowKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
    return;
  }

  if (event.key !== 'Tab') {
    return;
  }

  const focusables = getFocusableElements();
  if (focusables.length === 0) {
    return;
  }

  const first = focusables[0]!;
  const last = focusables[focusables.length - 1]!;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const dialogEl = resolveElement(dialogRef.value);
  const isInside = active !== null && (dialogEl?.contains(active) ?? false);

  if (event.shiftKey) {
    if (!isInside || active === first) {
      event.preventDefault();
      last.focus();
    }
  } else if (!isInside || active === last) {
    event.preventDefault();
    first.focus();
  }
}

function bindKeydown(): void {
  if (!isKeydownBound) {
    window.addEventListener('keydown', handleWindowKeydown);
    isKeydownBound = true;
  }
}

function unbindKeydown(): void {
  if (isKeydownBound) {
    window.removeEventListener('keydown', handleWindowKeydown);
    isKeydownBound = false;
  }
}

function releaseBodyLock(): void {
  if (releaseScrollLock) {
    releaseScrollLock();
    releaseScrollLock = null;
  }
}

watch(
  () => props.open,
  async (isOpen, wasOpen) => {
    if (isOpen) {
      previousFocused =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      bindKeydown();
      if (!releaseScrollLock) {
        releaseScrollLock = acquireBodyScrollLock();
      }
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
      closeButtonRef.value?.focus({ preventScroll: true });
    } else if (wasOpen) {
      motionCtx.revert();
      unbindKeydown();
      releaseBodyLock();
      const target = previousFocused;
      previousFocused = null;
      if (target?.isConnected) {
        target.focus({ preventScroll: true });
      }
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  motionCtx.revert();
  unbindKeydown();
  releaseBodyLock();
  previousFocused = null;
});
</script>

<template>
  <AnimatePresence>
    <Motion
      v-if="props.open"
      key="help-modal-backdrop"
      data-testid="help-modal-backdrop"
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
        aria-labelledby="help-modal-title"
        aria-describedby="help-modal-description"
        data-testid="help-modal"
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
            <h2
              id="help-modal-title"
              class="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
            >
              使用說明<span class="hidden md:inline">與快捷鍵</span>
            </h2>
            <p
              id="help-modal-description"
              class="mt-0.5 text-xs text-zinc-600 dark:text-gorilla-muted"
            >
              <span class="hidden md:inline"
                >TokenBridge 快速上手步驟、WCAG 檢核機制與鍵盤操作速查。</span
              >
              <span class="md:hidden">TokenBridge 快速上手步驟與 WCAG 檢核機制。</span>
            </p>
          </div>

          <button
            ref="closeButtonRef"
            type="button"
            data-testid="help-modal-close-icon"
            aria-label="關閉使用說明視窗"
            class="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-transparent text-zinc-600 transition-colors hover:border-zinc-900 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:text-gorilla-muted dark:hover:border-gorilla-border-strong dark:hover:text-zinc-100 dark:focus-visible:outline-lava"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          ref="bodyRef"
          data-testid="help-modal-body"
          role="region"
          aria-label="使用說明內容"
          tabindex="0"
          class="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 sm:p-5 dark:focus-visible:outline-lava"
        >
          <section aria-labelledby="help-quickstart-heading" class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span
                  class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white dark:bg-lava dark:text-lava-ink"
                >
                  01
                </span>
                <h3
                  id="help-quickstart-heading"
                  class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
                >
                  3 步快速上手
                </h3>
              </div>
              <span class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted"
                >QUICK START</span
              >
            </div>

            <ol class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <li
                v-for="item in QUICK_START_STEPS"
                :key="item.step"
                class="border border-zinc-900 bg-zinc-50 p-3 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
              >
                <p
                  class="font-mono text-[11px] font-semibold tracking-wide text-zinc-500 dark:text-lava"
                >
                  {{ item.step }}
                </p>
                <h4 class="mt-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {{ item.title }}
                </h4>
                <p class="mt-1.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {{ item.description }}
                </p>
              </li>
            </ol>
          </section>

          <section
            aria-labelledby="help-wcag-heading"
            class="space-y-3 border-t border-zinc-200 pt-4 dark:border-gorilla-divider"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span
                  class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white dark:bg-lava dark:text-lava-ink"
                >
                  02
                </span>
                <h3
                  id="help-wcag-heading"
                  class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
                >
                  WCAG 紅綠燈與一鍵修正
                </h3>
              </div>
              <span class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted"
                >WCAG 2.1 AA</span
              >
            </div>

            <ul class="space-y-2">
              <li
                v-for="item in WCAG_LEGEND_ITEMS"
                :key="item.badge"
                class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border border-zinc-200 bg-white px-3 py-2 dark:border-gorilla-border dark:bg-gorilla-recess"
              >
                <span
                  class="h-2.5 w-2.5 shrink-0 rounded-full"
                  :class="item.dotClass"
                  aria-hidden="true"
                />
                <span
                  class="inline-flex h-6 w-16 shrink-0 items-center justify-center border font-mono text-xs leading-none font-semibold"
                  :class="item.badgeClass"
                >
                  {{ item.badge }}
                </span>
                <span
                  class="font-mono text-xs font-semibold text-zinc-900 tabular-nums dark:text-zinc-100"
                >
                  {{ item.threshold }}
                </span>
                <span class="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">{{
                  item.description
                }}</span>
              </li>
            </ul>

            <ul
              class="space-y-2 border border-zinc-900 bg-zinc-50 p-3 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
            >
              <li
                v-for="rule in AUTO_FIX_RULES"
                :key="rule.title"
                class="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300"
              >
                <span class="font-semibold text-zinc-900 dark:text-zinc-100"
                  >{{ rule.title }}：</span
                >
                <span>{{ rule.detail }}</span>
              </li>
            </ul>
          </section>

          <section
            data-testid="help-shortcuts-section"
            aria-labelledby="help-shortcuts-heading"
            class="hidden space-y-3 border-t border-zinc-200 pt-4 md:block dark:border-gorilla-divider"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span
                  class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white dark:bg-lava dark:text-lava-ink"
                >
                  03
                </span>
                <h3
                  id="help-shortcuts-heading"
                  class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
                >
                  鍵盤快捷鍵速查
                </h3>
              </div>
              <span class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted">SHORTCUTS</span>
            </div>

            <ul
              class="divide-y divide-zinc-200 border border-zinc-900 bg-white dark:divide-gorilla-divider dark:border-gorilla-border-strong dark:bg-gorilla-recess"
            >
              <li
                v-for="shortcut in KEYBOARD_SHORTCUTS"
                :key="shortcut.description"
                class="flex flex-col gap-1.5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span class="text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">{{
                  shortcut.description
                }}</span>
                <span class="flex shrink-0 flex-wrap items-center gap-1.5">
                  <kbd
                    v-for="keyLabel in shortcut.keys"
                    :key="keyLabel"
                    class="inline-flex min-h-6 items-center border border-zinc-900 bg-zinc-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100"
                  >
                    {{ keyLabel }}
                  </kbd>
                </span>
              </li>
            </ul>
          </section>
        </div>

        <div
          class="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-zinc-900 px-4 py-3 sm:px-5 dark:border-gorilla-border-strong"
        >
          <p
            data-testid="help-modal-footer-hint"
            class="text-xs text-zinc-600 dark:text-gorilla-muted"
          >
            <span class="hidden md:inline">按 Esc 或</span>點擊遮罩即可關閉
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="help-start-tour-btn"
              class="hidden h-9 cursor-pointer items-center justify-center gap-1.5 border border-zinc-900 bg-white px-3.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 lg:inline-flex dark:border-gorilla-border-strong dark:bg-gorilla-recess dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
              @click="emit('start-tour')"
            >
              <Compass class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>開始 4 步互動導覽</span>
            </button>

            <button
              type="button"
              data-testid="help-modal-close-btn"
              class="inline-flex h-9 cursor-pointer items-center justify-center border border-zinc-900 bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-white"
              @click="emit('close')"
            >
              關閉
            </button>
          </div>
        </div>
      </Motion>
    </Motion>
  </AnimatePresence>
</template>
