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

async function handleClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null;

  const copyBtn = target?.closest('[data-copy-code]') as HTMLButtonElement | null;
  if (copyBtn) {
    event.preventDefault();
    const block = copyBtn.closest('.memo-code-block');
    const codeText = block?.querySelector('pre code')?.textContent ?? '';
    try {
      await navigator.clipboard.writeText(codeText);
      const prev = copyBtn.textContent;
      copyBtn.textContent = '已复制';
      window.setTimeout(() => {
        copyBtn.textContent = prev || '复制';
      }, 1600);
    } catch {
      copyBtn.textContent = '失败';
      window.setTimeout(() => {
        copyBtn.textContent = '复制';
      }, 1600);
    }
    return;
  }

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
