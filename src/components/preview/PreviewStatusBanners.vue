<script setup lang="ts">
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    singleColumn?: boolean;
  }>(),
  {
    singleColumn: false,
  },
);

const banners = [
  {
    id: 'success',
    label: '成功',
    message: '申請資料已送出，案件編號 #TC-20260412。',
    stripeVar: 'var(--preview-banner-success-stripe)',
    bgVar: 'var(--preview-banner-success-bg)',
    borderVar: 'var(--preview-banner-success-border)',
    textVar: 'var(--preview-banner-success-text)',
    icon: CheckCircle2,
  },
  {
    id: 'warning',
    label: '警告',
    message: '計畫書附件容量上限為 10 MB，建議先壓縮後上傳。',
    stripeVar: 'var(--preview-banner-warning-stripe)',
    bgVar: 'var(--preview-banner-warning-bg)',
    borderVar: 'var(--preview-banner-warning-border)',
    textVar: 'var(--preview-banner-warning-text)',
    icon: AlertTriangle,
  },
  {
    id: 'error',
    label: '錯誤',
    message: '系統偵測到必填欄位尚未填寫完整，請檢查標示區塊。',
    stripeVar: 'var(--preview-banner-error-stripe)',
    bgVar: 'var(--preview-banner-error-bg)',
    borderVar: 'var(--preview-banner-error-border)',
    textVar: 'var(--preview-banner-error-text)',
    icon: XCircle,
  },
] as const;
</script>

<template>
  <section
    data-testid="preview-status-banners"
    aria-label="系統狀態提示條示範"
    class="grid grid-cols-1 gap-[calc(var(--preview-spacing)*2.5)]"
    :class="props.singleColumn ? '' : '@2xl:grid-cols-3 @2xl:gap-[calc(var(--preview-spacing)*3)]'"
  >
    <div
      v-for="banner in banners"
      :key="banner.id"
      :data-preview-flip="`banner-${banner.id}`"
      class="relative flex items-start gap-[calc(var(--preview-spacing)*2.5)] overflow-hidden border py-[calc(var(--preview-spacing)*2.5)] pr-[calc(var(--preview-spacing)*3.5)] pl-[calc(var(--preview-spacing)*4)] @lg:gap-[calc(var(--preview-spacing)*3)] @lg:py-[calc(var(--preview-spacing)*3)] @lg:pr-[calc(var(--preview-spacing)*4)] @lg:pl-[calc(var(--preview-spacing)*5)]"
      :style="{
        backgroundColor: banner.bgVar,
        borderColor: banner.borderVar,
        color: banner.textVar,
        borderRadius: 'var(--preview-radius-base)',
        boxShadow: 'var(--preview-shadow-card)',
      }"
    >
      <span
        class="pointer-events-none absolute inset-y-0 left-0 w-1"
        :style="{ backgroundColor: banner.stripeVar }"
        aria-hidden="true"
      />
      <component
        :is="banner.icon"
        class="mt-[0.15em] h-[1.1em] w-[1.1em] shrink-0"
        :style="{ color: banner.stripeVar }"
        aria-hidden="true"
      />
      <p class="min-w-0 text-[0.875em] leading-[1.5] wrap-anywhere">
        <strong class="font-semibold">{{ banner.label }}：</strong>
        <span>{{ banner.message }}</span>
      </p>
    </div>
  </section>
</template>
