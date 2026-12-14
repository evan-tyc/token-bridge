<script setup lang="ts">
import { Landmark, Search } from 'lucide-vue-next';
import { ref } from 'vue';

const navLinks = ['最新消息', '補助計畫', '青年創業'] as const;
const activeLink = ref<string>('補助計畫');
const searchQuery = ref('');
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
      class="flex flex-col gap-[calc(var(--preview-spacing)*3)] px-[calc(var(--preview-spacing)*4)] py-[calc(var(--preview-spacing)*3)] @lg:flex-row @lg:flex-wrap @lg:items-center @lg:justify-between @lg:gap-[calc(var(--preview-spacing)*4)] @lg:px-[calc(var(--preview-spacing)*6)] @lg:py-[calc(var(--preview-spacing)*3.5)]"
    >
      <div class="flex min-w-0 items-center gap-3">
        <div
          class="flex h-[2.25em] w-[2.25em] shrink-0 items-center justify-center"
          style="
            background-color: var(--preview-primary);
            color: var(--preview-on-primary);
            border-radius: min(var(--preview-radius-base), 12px);
          "
        >
          <Landmark class="h-[1.15em] w-[1.15em]" aria-hidden="true" />
        </div>
        <div class="min-w-0">
          <p
            class="text-[1em] leading-[1.35] font-bold tracking-tight wrap-anywhere"
            style="color: var(--preview-text-primary)"
          >
            臺中市政府青年局
          </p>
          <p
            class="text-[0.75em] leading-[1.35] tracking-wide wrap-anywhere"
            style="color: var(--preview-text-muted)"
          >
            Youth Development Bureau
          </p>
        </div>
      </div>

      <div
        class="flex min-w-0 flex-col gap-2.5 border-t pt-2.5 @lg:flex-row @lg:flex-wrap @lg:items-center @lg:gap-x-5 @lg:border-t-0 @lg:pt-0"
        style="border-color: color-mix(in srgb, var(--preview-text-muted) 16%, transparent)"
      >
        <nav aria-label="預覽導覽列" class="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <a
            v-for="link in navLinks"
            :key="link"
            href="#preview-nav"
            :aria-current="activeLink === link ? 'page' : undefined"
            class="border-b-2 py-0.5 text-[0.875em] leading-[1.4] whitespace-nowrap transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2"
            :class="activeLink === link ? 'font-semibold' : 'font-medium'"
            :style="{
              color: 'var(--preview-text-primary)',
              borderBottomColor: activeLink === link ? 'var(--preview-primary)' : 'transparent',
              outlineColor: 'var(--preview-primary)',
            }"
            @click.prevent="activeLink = link"
          >
            {{ link }}
          </a>
        </nav>

        <div
          class="relative w-full min-w-0 @lg:w-[11em] @lg:max-w-full @lg:flex-initial @2xl:w-[13em]"
        >
          <Search
            class="pointer-events-none absolute top-1/2 left-[0.7em] h-[0.95em] w-[0.95em] -translate-y-1/2"
            style="color: var(--preview-text-muted)"
            aria-hidden="true"
          />
          <input
            id="preview-navbar-search"
            v-model="searchQuery"
            name="preview-navbar-search"
            type="search"
            aria-label="搜尋補助或活動關鍵字"
            placeholder="搜尋補助或活動關鍵字"
            class="w-full border py-[calc(var(--preview-spacing)*1.5)] pr-[calc(var(--preview-spacing)*3)] pl-[2.25em] text-[0.8125em] leading-[1.4] placeholder:[color:var(--preview-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-1"
            style="
              background-color: var(--preview-background);
              color: var(--preview-text-primary);
              border-color: color-mix(in srgb, var(--preview-text-muted) 28%, transparent);
              border-radius: min(var(--preview-radius-base), 12px);
              outline-color: var(--preview-primary);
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
