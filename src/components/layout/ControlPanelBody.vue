<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import TokenControlPanel from '@/components/controls/TokenControlPanel.vue';

const LocalBookmarksPanel = defineAsyncComponent(
  () => import('@/components/controls/LocalBookmarksPanel.vue'),
);
import type { RemovedBookmarkPayload } from '@/stores/useBookmarkStore';
import type {
  LocalColorBookmark,
  TokenColorKey,
  TokenPreset,
  WcagFixOutcome,
  WorkbenchControlTab,
} from '@/types/tokens';

const props = withDefaults(
  defineProps<{
    activeTab: WorkbenchControlTab;
    idPrefix?: string;
    tabTestIdPrefix?: string;
    highlightedKeys: readonly TokenColorKey[];
    wcagAnchored: boolean;
    showMobileReset?: boolean;
    canReset?: boolean;
  }>(),
  {
    idPrefix: '',
    tabTestIdPrefix: 'tab',
    showMobileReset: false,
    canReset: false,
  },
);

const emit = defineEmits<{
  'preset-applied': [preset: TokenPreset];
  'wcag-fixed': [outcome: WcagFixOutcome];
  reset: [];
  saved: [bookmark: LocalColorBookmark];
  applied: [bookmark: LocalColorBookmark];
  'toggled-like': [bookmark: LocalColorBookmark];
  'toggled-final': [bookmark: LocalColorBookmark];
  removed: [payload: RemovedBookmarkPayload];
  'limit-reached': [];
}>();

const scopedId = (base: string): string => (props.idPrefix ? `${props.idPrefix}-${base}` : base);
</script>

<template>
  <div
    v-if="props.activeTab === 'controls'"
    :id="scopedId('tabpanel-controls')"
    role="tabpanel"
    :aria-labelledby="`${props.tabTestIdPrefix}-controls`"
  >
    <TokenControlPanel
      :id-prefix="props.idPrefix"
      :highlighted-keys="props.highlightedKeys"
      :wcag-anchored="props.wcagAnchored"
      :show-mobile-reset="props.showMobileReset"
      :can-reset="props.canReset"
      @preset-applied="emit('preset-applied', $event)"
      @wcag-fixed="emit('wcag-fixed', $event)"
      @reset="emit('reset')"
    />
  </div>

  <div
    v-else
    :id="scopedId('tabpanel-bookmarks')"
    role="tabpanel"
    :aria-labelledby="`${props.tabTestIdPrefix}-bookmarks`"
  >
    <LocalBookmarksPanel
      :id-prefix="props.idPrefix"
      @saved="emit('saved', $event)"
      @applied="emit('applied', $event)"
      @toggled-like="emit('toggled-like', $event)"
      @toggled-final="emit('toggled-final', $event)"
      @removed="emit('removed', $event)"
      @limit-reached="emit('limit-reached')"
    />
  </div>
</template>
