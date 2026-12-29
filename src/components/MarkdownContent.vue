<script setup lang="ts">
import { computed } from 'vue';
import { renderMarkdownSafe } from '@/src/utils/markdown';

const props = defineProps<{
  content: string;
}>();

const emit = defineEmits<{
  (e: 'click-tag', tag: string): void;
}>();

const renderedHtml = computed(() => renderMarkdownSafe(props.content));

function handleClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null;
  const tagEl = target?.closest('[data-tag]') as HTMLElement | null;
  if (tagEl?.dataset.tag) {
    event.preventDefault();
    emit('click-tag', tagEl.dataset.tag);
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const target = event.target as HTMLElement | null;
  const tagEl = target?.closest('[data-tag]') as HTMLElement | null;
  if (tagEl?.dataset.tag) {
    event.preventDefault();
    emit('click-tag', tagEl.dataset.tag);
  }
}
</script>

<template>
  <div
    class="memo-prose"
    v-html="renderedHtml"
    @click="handleClick"
    @keydown="handleKeydown"
  />
</template>
