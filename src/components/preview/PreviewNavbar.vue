<script setup lang="ts">
import { Landmark, Search } from 'lucide-vue-next';

const navLinks = ['最新消息', '補助計畫', '青年創業'];
</script>

<template>
  <header
    class="border-b"
    style="
      background-color: var(--preview-surface);
      border-color: color-mix(in srgb, var(--preview-text-muted) 22%, transparent);
    "
  >
    <div
      class="flex flex-col gap-3 px-4 py-3 @lg:flex-row @lg:flex-wrap @lg:items-center @lg:justify-between @lg:gap-4 @lg:px-6 @lg:py-3.5"
    >
      <div class="flex items-center gap-3">
        <div
          class="flex h-[2.25em] w-[2.25em] shrink-0 items-center justify-center"
          style="
            background-color: var(--preview-primary);
            color: var(--preview-on-primary);
            border-radius: var(--preview-radius-base);
          "
        >
          <Landmark class="h-[1.15em] w-[1.15em]" aria-hidden="true" />
        </div>
        <div>
          <p
            class="text-[1em] leading-[1.35] font-bold tracking-tight"
            style="color: var(--preview-text-primary)"
          >
            臺中市政府青年局
          </p>
          <p
            class="text-[0.75em] leading-[1.35] tracking-wide"
            style="color: var(--preview-text-muted)"
          >
            Youth Development Bureau
          </p>
        </div>
      </div>

      <div
        class="flex flex-col gap-2.5 border-t pt-2.5 @lg:flex-row @lg:flex-wrap @lg:items-center @lg:gap-x-5 @lg:border-t-0 @lg:pt-0"
        style="border-color: color-mix(in srgb, var(--preview-text-muted) 16%, transparent)"
      >
        <nav aria-label="預覽導覽列" class="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <a
            v-for="link in navLinks"
            :key="link"
            href="#preview-nav"
            class="text-[0.875em] leading-[1.4] font-medium whitespace-nowrap transition-opacity hover:opacity-75"
            style="color: var(--preview-text-primary)"
            @click.prevent
          >
            {{ link }}
          </a>
        </nav>

        <div class="relative w-full min-w-0 @lg:w-52 @lg:flex-initial">
          <Search
            class="pointer-events-none absolute top-1/2 left-2.5 h-[0.95em] w-[0.95em] -translate-y-1/2"
            style="color: var(--preview-text-muted)"
            aria-hidden="true"
          />
          <input
            type="search"
            readonly
            aria-label="搜尋補助或活動關鍵字"
            placeholder="搜尋補助或活動關鍵字"
            class="w-full border py-1.5 pr-3 pl-8 text-[0.8125em] leading-[1.4] outline-none"
            style="
              background-color: var(--preview-background);
              color: var(--preview-text-primary);
              border-color: color-mix(in srgb, var(--preview-text-muted) 28%, transparent);
              border-radius: var(--preview-radius-base);
            "
          />
        </div>
      </div>
    </div>

    <div class="grid h-[3px] grid-cols-4">
      <div class="col-span-3" style="background-color: var(--preview-primary)" />
      <div class="col-span-1" style="background-color: var(--preview-secondary)" />
    </div>
  </header>
</template>
