<script setup lang="ts">
import { Motion } from 'motion-v';
import { SPRING_SEGMENT } from '@/utils/motion';

defineProps<{
  layoutId: string;
}>();
</script>

<template>
  <Motion
    as="span"
    :layout-id="layoutId"
    :transition="SPRING_SEGMENT"
    data-testid="segmented-active-pill"
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
  />
</template>
