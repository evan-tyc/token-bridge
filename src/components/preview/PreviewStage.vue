<script setup lang="ts">
import PreviewEventCard from '@/components/preview/PreviewEventCard.vue';
import PreviewMiniForm from '@/components/preview/PreviewMiniForm.vue';
import PreviewNavbar from '@/components/preview/PreviewNavbar.vue';
import PreviewStatusBanners from '@/components/preview/PreviewStatusBanners.vue';
import { useTokenStore } from '@/stores/useTokenStore';

const tokenStore = useTokenStore();
</script>

<template>
  <div class="workbench-dot-grid min-h-full p-5 sm:p-6 lg:p-8">
    <div
      class="mx-auto max-w-4xl overflow-hidden border border-zinc-900 shadow-xs"
      :style="[
        tokenStore.previewCssVars,
        {
          fontSize: 'var(--preview-text-base)',
          backgroundColor: 'var(--preview-background)',
          color: 'var(--preview-text-primary)',
        },
      ]"
    >
      <PreviewNavbar />

      <div class="space-y-5 p-5 sm:p-6">
        <PreviewEventCard />
        <PreviewMiniForm />
        <PreviewStatusBanners />
      </div>
    </div>
  </div>
</template>
