<script setup lang="ts">
const tags = ['創業補助', '開放申請'];
</script>

<template>
  <article
    data-testid="preview-event-card"
    class="relative overflow-hidden p-[calc(var(--preview-spacing)*4)] pl-[calc(var(--preview-spacing)*5)] @lg:p-[calc(var(--preview-spacing)*6)] @lg:pl-[calc(var(--preview-spacing)*7)]"
    style="
      background-color: var(--preview-surface);
      border: var(--preview-border-card);
      border-radius: var(--preview-radius-base);
      box-shadow: var(--preview-shadow-card);
    "
  >
    <span
      class="pointer-events-none absolute inset-y-0 left-0 w-1"
      style="background-color: var(--preview-primary)"
      aria-hidden="true"
    />

    <div
      class="mb-[calc(var(--preview-spacing)*3)] flex flex-wrap items-center gap-[calc(var(--preview-spacing)*2)]"
    >
      <span
        v-for="tag in tags"
        :key="tag"
        class="inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[0.75em] leading-[1.4] font-medium"
        style="
          background-color: color-mix(
            in oklab,
            var(--preview-secondary) 14%,
            var(--preview-surface)
          );
          border-color: color-mix(in oklab, var(--preview-secondary) 42%, transparent);
          color: var(--preview-text-primary);
          border-radius: min(var(--preview-radius-base), 12px);
        "
      >
        <span
          class="h-1.5 w-1.5 shrink-0 rounded-full"
          style="background-color: var(--preview-secondary)"
          aria-hidden="true"
        />
        <span>{{ tag }}</span>
      </span>
    </div>

    <h3
      class="text-[1.125em] leading-[1.4] font-bold tracking-tight @lg:text-[1.25em]"
      style="color: var(--preview-text-primary)"
    >
      2026 臺中青年創業孵化計畫徵件開跑
    </h3>

    <p
      data-preview-paragraph
      data-preview-min-leading="1.6"
      class="mt-2.5 text-[0.9375em] leading-[1.6]"
      style="color: var(--preview-text-muted)"
    >
      提供最高 50 萬元創業啟動金與一對一業師輔導，協助青年團隊完成商模驗證與市場落地。
    </p>

    <div
      class="mt-[calc(var(--preview-spacing)*4)] flex flex-col items-stretch gap-[calc(var(--preview-spacing)*2.5)] @lg:mt-[calc(var(--preview-spacing)*5)] @lg:flex-row @lg:flex-wrap @lg:items-center @lg:gap-[calc(var(--preview-spacing)*3)]"
    >
      <button
        type="button"
        class="w-full cursor-pointer px-[calc(var(--preview-spacing)*4)] py-[calc(var(--preview-spacing)*2)] text-center text-[0.875em] leading-[1.4] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 @lg:w-auto"
        style="
          background-color: var(--preview-primary);
          color: var(--preview-on-primary);
          border-radius: var(--preview-radius-base);
          outline-color: var(--preview-primary);
        "
      >
        立即線上申請
      </button>

      <button
        type="button"
        class="preview-secondary-btn w-full cursor-pointer border-[1.5px] px-[calc(var(--preview-spacing)*4)] py-[calc(var(--preview-spacing)*2)] text-center text-[0.875em] leading-[1.4] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 @lg:w-auto"
        style="
          border-color: var(--preview-secondary);
          color: var(--preview-text-primary);
          border-radius: var(--preview-radius-base);
          outline-color: var(--preview-secondary);
        "
      >
        查看申請簡章
      </button>
    </div>
  </article>
</template>

<style scoped>
.preview-secondary-btn {
  background-color: color-mix(in oklab, var(--preview-secondary) 10%, var(--preview-surface));
}

.preview-secondary-btn:hover {
  background-color: color-mix(in oklab, var(--preview-secondary) 18%, var(--preview-surface));
}
</style>
