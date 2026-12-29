<script setup lang="ts">
import { ref } from 'vue';
import { ChevronRight, Hash } from 'lucide-vue-next';
import type { TagNode } from '@/src/types/memos';

const props = defineProps<{
  node: TagNode;
  selectedTag: string;
}>();

const emit = defineEmits<{
  (e: 'select', tag: string): void;
}>();

const expanded = ref(true);
</script>

<template>
  <div>
    <div
      class="group flex items-center gap-1 rounded-lg px-2 py-1.5 text-[13px] transition-colors cursor-pointer select-none"
      :class="
        selectedTag === node.fullTag
          ? 'bg-accent-soft text-accent font-medium'
          : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
      "
      :style="{ paddingLeft: `${8 + node.depth * 14}px` }"
      @click="emit('select', node.fullTag)"
    >
      <button
        v-if="node.children.length > 0"
        type="button"
        @click.stop="expanded = !expanded"
        class="w-4 h-4 inline-flex items-center justify-center rounded hover:bg-line text-ink-subtle shrink-0 cursor-pointer"
        :aria-label="expanded ? '折叠子标签' : '展开子标签'"
      >
        <ChevronRight
          class="w-3.5 h-3.5 transition-transform duration-150"
          :class="{ 'rotate-90': expanded }"
        />
      </button>
      <Hash
        v-else
        class="w-3.5 h-3.5 shrink-0 opacity-60"
      />
      <span class="truncate flex-1">{{ node.label }}</span>
      <span
        v-if="node.count > 0"
        class="font-mono text-[11px] tabular-nums text-ink-subtle shrink-0 pl-2"
        :class="selectedTag === node.fullTag ? 'text-accent' : ''"
      >
        {{ node.count }}
      </span>
    </div>

    <div v-if="node.children.length > 0 && expanded" class="mt-0.5 space-y-0.5">
      <TagTreeItem
        v-for="child in node.children"
        :key="child.fullTag"
        :node="child"
        :selected-tag="selectedTag"
        @select="emit('select', $event)"
      />
    </div>
  </div>
</template>
