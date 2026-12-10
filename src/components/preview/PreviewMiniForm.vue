<script setup lang="ts">
import { AlertCircle } from 'lucide-vue-next';
</script>

<template>
  <section
    aria-labelledby="preview-form-heading"
    class="border p-4 shadow-xs @lg:p-6"
    style="
      background-color: var(--preview-surface);
      border-color: color-mix(in srgb, var(--preview-text-muted) 20%, transparent);
      border-radius: var(--preview-radius-base);
    "
  >
    <h3 id="preview-form-heading" class="sr-only">申請聯絡表單示範</h3>

    <div class="space-y-3.5 @lg:space-y-4">
      <div>
        <label
          for="preview-contact-email"
          class="mb-1.5 block text-[0.875em] leading-[1.4] font-semibold"
          style="color: var(--preview-text-primary)"
        >
          申請聯絡信箱
        </label>
        <input
          id="preview-contact-email"
          type="email"
          readonly
          value="applicant@taichung"
          placeholder="name@example.com"
          aria-invalid="true"
          aria-describedby="preview-email-error"
          class="w-full border-[1.5px] px-3 py-2 text-[0.9375em] leading-[1.5] outline-none"
          style="
            background-color: var(--preview-background);
            color: var(--preview-text-primary);
            border-color: #dc2626;
            border-radius: var(--preview-radius-base);
          "
        />
        <p
          id="preview-email-error"
          class="mt-1.5 flex items-start gap-1.5 text-[0.8125em] leading-[1.4] font-medium text-[#B91C1C]"
        >
          <AlertCircle class="mt-[0.15em] h-[1em] w-[1em] shrink-0" aria-hidden="true" />
          <span>請輸入有效的電子郵件格式，以便寄發審查通知。</span>
        </p>
      </div>

      <label class="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked
          readonly
          class="mt-[0.2em] h-[1em] w-[1em] shrink-0"
          style="accent-color: var(--preview-primary)"
        />
        <span class="text-[0.875em] leading-[1.5]" style="color: var(--preview-text-primary)">
          我已閱讀並同意個人資料蒐集聲明
        </span>
      </label>
    </div>
  </section>
</template>
