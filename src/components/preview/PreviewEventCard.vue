<script setup lang="ts">
const tags = ['創業補助', '開放申請'];
</script>

<template>
  <article
    class="border border-l-4 p-4 shadow-xs @lg:p-6"
    style="
      background-color: var(--preview-surface);
      border-color: color-mix(in srgb, var(--preview-text-muted) 20%, transparent);
      border-left-color: var(--preview-primary);
      border-radius: var(--preview-radius-base);
    "
  >
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <span
        v-for="tag in tags"
        :key="tag"
        class="border px-2.5 py-0.5 text-[0.75em] leading-[1.4] font-medium"
        style="
          background-color: color-mix(
            in srgb,
            var(--preview-secondary) 12%,
            var(--preview-surface)
          );
          border-color: color-mix(in srgb, var(--preview-secondary) 35%, transparent);
          color: var(--preview-text-primary);
          border-radius: var(--preview-radius-base);
        "
      >
        {{ tag }}
      </span>
    </div>

    <h3
      class="text-[1.125em] leading-[1.4] font-bold tracking-tight @lg:text-[1.25em]"
      style="color: var(--preview-text-primary)"
    >
      2026 臺中青年創業孵化計畫徵件開跑
    </h3>

    <p class="mt-2.5 text-[0.9375em] leading-[1.6]" style="color: var(--preview-text-muted)">
      提供最高 50 萬元創業啟動金與一對一業師輔導，協助青年團隊完成商模驗證與市場落地。
    </p>

    <div
      class="mt-4 flex flex-col items-stretch gap-2.5 @lg:mt-5 @lg:flex-row @lg:flex-wrap @lg:items-center @lg:gap-3"
    >
      <button
        type="button"
        class="w-full cursor-pointer px-4 py-2 text-center text-[0.875em] leading-[1.4] font-semibold transition-opacity hover:opacity-90 @lg:w-auto"
        style="
          background-color: var(--preview-primary);
          color: var(--preview-on-primary);
          border-radius: var(--preview-radius-base);
        "
      >
        立即線上申請
      </button>

      <button
        type="button"
        class="preview-secondary-btn w-full cursor-pointer border-[1.5px] px-4 py-2 text-center text-[0.875em] leading-[1.4] font-semibold transition-colors @lg:w-auto"
        style="
          border-color: var(--preview-secondary);
          color: var(--preview-text-primary);
          border-radius: var(--preview-radius-base);
        "
      >
        查看申請簡章
      </button>
    </div>
  </article>
</template>

<style scoped>
.preview-secondary-btn {
  background-color: var(--preview-surface);
}

.preview-secondary-btn:hover {
  background-color: color-mix(in srgb, var(--preview-secondary) 10%, var(--preview-surface));
}
</style>
