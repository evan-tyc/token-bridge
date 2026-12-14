<script setup lang="ts">
import { AlertCircle } from 'lucide-vue-next';
import { computed, ref } from 'vue';

const emailDraft = ref('applicant@taichung');
const agreed = ref(true);

const isEmailInvalid = computed(() => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailDraft.value.trim()));
</script>

<template>
  <section
    data-testid="preview-mini-form"
    aria-labelledby="preview-form-heading"
    class="p-[calc(var(--preview-spacing)*4)] @lg:p-[calc(var(--preview-spacing)*6)]"
    style="
      background-color: var(--preview-surface);
      border: var(--preview-border-card);
      border-radius: var(--preview-radius-base);
      box-shadow: var(--preview-shadow-card);
    "
  >
    <h3
      id="preview-form-heading"
      class="mb-[calc(var(--preview-spacing)*3)] text-[1em] leading-[1.4] font-bold tracking-tight"
      style="color: var(--preview-text-primary)"
    >
      線上審查通知設定
    </h3>

    <div
      class="flex flex-col gap-[calc(var(--preview-spacing)*3.5)] @lg:gap-[calc(var(--preview-spacing)*4)]"
    >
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
          v-model="emailDraft"
          type="email"
          placeholder="name@example.com"
          :aria-invalid="isEmailInvalid"
          :aria-describedby="isEmailInvalid ? 'preview-email-error' : undefined"
          class="w-full border-[1.5px] px-[calc(var(--preview-spacing)*3.5)] py-[calc(var(--preview-spacing)*2)] text-[0.9375em] leading-[1.5] placeholder:[color:var(--preview-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-1"
          :style="{
            backgroundColor: 'var(--preview-background)',
            color: 'var(--preview-text-primary)',
            borderColor: isEmailInvalid
              ? 'var(--preview-danger-border)'
              : 'color-mix(in srgb, var(--preview-text-muted) 32%, transparent)',
            borderRadius: 'min(var(--preview-radius-base), 12px)',
            outlineColor: 'var(--preview-primary)',
          }"
        />
        <p
          v-if="isEmailInvalid"
          id="preview-email-error"
          class="mt-1.5 flex items-start gap-1.5 text-[0.8125em] leading-[1.4] font-medium"
          style="color: var(--preview-danger-text)"
        >
          <AlertCircle class="mt-[0.15em] h-[1em] w-[1em] shrink-0" aria-hidden="true" />
          <span>請輸入有效的電子郵件格式，以便寄發審查通知。</span>
        </p>
      </div>

      <label for="preview-privacy-agree" class="flex cursor-pointer items-start gap-2.5">
        <input
          id="preview-privacy-agree"
          v-model="agreed"
          name="preview-privacy-agree"
          type="checkbox"
          class="mt-[0.2em] h-[1em] w-[1em] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
          style="accent-color: var(--preview-primary); outline-color: var(--preview-primary)"
        />
        <span class="text-[0.875em] leading-[1.5]" style="color: var(--preview-text-primary)">
          我已閱讀並同意個人資料蒐集聲明
        </span>
      </label>
    </div>
  </section>
</template>
