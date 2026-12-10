<script setup lang="ts">
import { Check } from 'lucide-vue-next';

defineProps<{
  message: string | null;
}>();
</script>

<template>
  <div
    v-if="message"
    role="status"
    aria-live="polite"
    class="fixed right-5 bottom-5 z-60 flex items-center gap-2 border border-zinc-900 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-md"
  >
    <Check class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    <span>{{ message }}</span>
  </div>
</template>
