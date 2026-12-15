<script setup lang="ts">
import { UI_BADGE_STEP_NUM } from '@/constants/uiClasses';

withDefaults(
  defineProps<{
    step: string;
    title: string;
    headingId: string;
    meta?: string;
    headingTag?: 'h2' | 'h3';
    focusable?: boolean;
  }>(),
  {
    meta: undefined,
    headingTag: 'h2',
    focusable: false,
  },
);
</script>

<template>
  <div class="flex items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <span :class="UI_BADGE_STEP_NUM">{{ step }}</span>
      <component
        :is="headingTag"
        :id="headingId"
        :tabindex="focusable ? -1 : undefined"
        class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
        :class="
          focusable
            ? 'focus:outline-2 focus:outline-offset-2 focus:outline-zinc-900 dark:focus:outline-lava'
            : ''
        "
      >
        {{ title }}
      </component>
    </div>
    <slot name="meta">
      <span v-if="meta" class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted">
        {{ meta }}
      </span>
    </slot>
  </div>
</template>
