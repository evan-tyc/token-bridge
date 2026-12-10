<script setup lang="ts">
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-vue-next';

const banners = [
  {
    id: 'success',
    label: '成功',
    message: '申請資料已送出，案件編號 #TC-20260412。',
    stripeColor: '#15803D',
    bgColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    textColor: '#14532D',
    icon: CheckCircle2,
  },
  {
    id: 'warning',
    label: '警告',
    message: '計畫書附件容量上限為 10 MB，建議先壓縮後上傳。',
    stripeColor: '#B45309',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    textColor: '#78350F',
    icon: AlertTriangle,
  },
  {
    id: 'error',
    label: '錯誤',
    message: '系統偵測到必填欄位尚未填寫完整，請檢查標示區塊。',
    stripeColor: '#B91C1C',
    bgColor: '#FEF2F2',
    borderColor: '#FECACA',
    textColor: '#7F1D1D',
    icon: XCircle,
  },
] as const;
</script>

<template>
  <section aria-label="系統狀態提示條示範" class="space-y-2.5">
    <div
      v-for="banner in banners"
      :key="banner.id"
      class="flex items-start gap-2.5 border border-l-4 px-3.5 py-2.5 @lg:gap-3 @lg:px-4 @lg:py-3"
      :style="{
        backgroundColor: banner.bgColor,
        borderColor: banner.borderColor,
        borderLeftColor: banner.stripeColor,
        color: banner.textColor,
        borderRadius: 'var(--preview-radius-base)',
      }"
    >
      <component
        :is="banner.icon"
        class="mt-[0.15em] h-[1.1em] w-[1.1em] shrink-0"
        :style="{ color: banner.stripeColor }"
        aria-hidden="true"
      />
      <p class="text-[0.875em] leading-[1.5]">
        <strong class="font-semibold">{{ banner.label }}：</strong>
        <span>{{ banner.message }}</span>
      </p>
    </div>
  </section>
</template>
