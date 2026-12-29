<script setup lang="ts">
import { Archive, BookText, Pin, X } from 'lucide-vue-next';
import ActivityHeatmap from './ActivityHeatmap.vue';
import TagTreeItem from './TagTreeItem.vue';
import { useMemosStore } from '@/src/composables/useMemosStore';
import type { SidebarSection } from '@/src/types/memos';

const props = defineProps<{
  mobileOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close-mobile'): void;
}>();

const store = useMemosStore();

function handleSelectSection(next: SidebarSection) {
  store.setSection(next, true);
  emit('close-mobile');
}

function handleSelectTag(tag: string) {
  store.setTag(tag);
  emit('close-mobile');
}

function handleSelectDate(dateKey: string) {
  store.setSelectedDate(dateKey);
  emit('close-mobile');
}

const navItems: Array<{ id: SidebarSection; label: string; icon: typeof BookText }> = [
  { id: 'all', label: '全部笔记', icon: BookText },
  { id: 'pinned', label: '置顶笔记', icon: Pin },
  { id: 'archived', label: '归档', icon: Archive },
];

function getCount(id: SidebarSection): number {
  if (id === 'all') return store.normalCount.value;
  if (id === 'pinned') return store.pinnedCount.value;
  return store.archivedCount.value;
}
</script>

<template>
  <!-- Mobile backdrop -->
  <div
    v-if="mobileOpen"
    class="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] lg:hidden"
    @click="emit('close-mobile')"
  />

  <aside
    class="fixed lg:sticky top-0 lg:top-14 left-0 z-50 lg:z-10 h-screen lg:h-[calc(100vh-3.5rem)] w-[264px] shrink-0 bg-canvas border-r border-line flex flex-col overflow-y-auto transition-transform duration-200 lg:translate-x-0"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full'"
  >
    <!-- Mobile drawer header -->
    <div class="flex lg:hidden items-center justify-between px-4 h-14 border-b border-line shrink-0">
      <span class="font-serif text-[18px] font-semibold tracking-tight text-ink">纸笺</span>
      <button
        type="button"
        @click="emit('close-mobile')"
        class="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
        aria-label="关闭侧栏"
      >
        <X class="w-[18px] h-[18px]" />
      </button>
    </div>

    <div class="p-4 space-y-6 flex-1">
      <!-- User summary -->
      <div class="flex items-center justify-between gap-2 pb-4 border-b border-line">
        <div class="min-w-0">
          <p class="text-[14px] font-semibold text-ink truncate">
            {{ store.user.value?.displayName || store.user.value?.username || '用户' }}
          </p>
          <p class="text-[12px] text-ink-subtle font-mono truncate">
            @{{ store.user.value?.username || 'memos' }}
          </p>
        </div>
        <div class="text-right shrink-0">
          <p class="text-[15px] font-mono font-medium tabular-nums text-ink leading-tight">
            {{ store.normalCount.value }}
          </p>
          <p class="text-[11px] text-ink-subtle">笔记</p>
        </div>
      </div>

      <!-- Heatmap -->
      <ActivityHeatmap
        :date-counts="store.activityDateCounts.value"
        :selected-date="store.selectedDate.value"
        @select-date="handleSelectDate"
      />

      <!-- Primary sections (aligned strictly with official /api NORMAL & ARCHIVED) -->
      <nav class="space-y-0.5 pt-2 border-t border-line" aria-label="笔记分类">
        <button
          v-for="item in navItems"
          :key="item.id"
          type="button"
          @click="handleSelectSection(item.id)"
          class="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13.5px] transition-colors cursor-pointer whitespace-nowrap"
          :class="
            store.section.value === item.id && !store.hasActiveFilters.value
              ? 'bg-accent-soft text-accent font-medium'
              : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
          "
        >
          <span class="flex items-center gap-2.5 min-w-0">
            <component :is="item.icon" class="w-4 h-4 shrink-0" />
            <span>{{ item.label }}</span>
          </span>
          <span
            class="font-mono text-[11.5px] tabular-nums shrink-0"
            :class="
              store.section.value === item.id && !store.hasActiveFilters.value
                ? 'text-accent'
                : 'text-ink-subtle'
            "
          >
            {{ getCount(item.id) }}
          </span>
        </button>
      </nav>

      <!-- Tags section -->
      <div class="pt-2 border-t border-line space-y-2">
        <div class="flex items-center justify-between px-1 text-[12px]">
          <span class="text-ink-muted font-medium">
            标签
            <span v-if="store.totalTagsCount.value > 0" class="font-mono tabular-nums text-ink-subtle ml-1">
              {{ store.totalTagsCount.value }}
            </span>
          </span>
          <button
            v-if="store.selectedTag.value"
            type="button"
            @click="store.setTag('')"
            class="text-accent hover:underline cursor-pointer"
          >
            全部
          </button>
        </div>

        <div v-if="store.tagTree.value.length > 0" class="space-y-0.5">
          <TagTreeItem
            v-for="node in store.tagTree.value"
            :key="node.fullTag"
            :node="node"
            :selected-tag="store.selectedTag.value"
            @select="handleSelectTag"
          />
        </div>
        <p v-else class="px-1 py-2 text-[12.5px] text-ink-subtle leading-relaxed">
          暂无标签，在笔记中使用 <code class="font-mono text-[11.5px]">#标签</code> 即可自动归类。
        </p>
      </div>
    </div>
  </aside>
</template>
