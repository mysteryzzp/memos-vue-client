<script setup lang="ts">
import { computed } from 'vue';
import { renderMarkdownSafe } from '@/src/utils/markdown';

const props = withDefaults(
  defineProps<{
    content: string;
    interactiveTasks?: boolean;
  }>(),
  {
    interactiveTasks: false,
  }
);

const emit = defineEmits<{
  (e: 'click-tag', tag: string): void;
  (e: 'toggle-task', payload: { index: number; checked: boolean }): void;
}>();

const renderedHtml = computed(() =>
  renderMarkdownSafe(props.content, { interactiveTasks: props.interactiveTasks })
);

function handleChange(event: Event) {
  if (!props.interactiveTasks) return;
  const target = event.target as HTMLInputElement | null;
  if (!target || target.type !== 'checkbox' || target.dataset.taskIndex === undefined) return;
  const index = Number.parseInt(target.dataset.taskIndex, 10);
  if (Number.isNaN(index)) return;
  emit('toggle-task', { index, checked: target.checked });
}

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
    @change="handleChange"
    @keydown="handleKeydown"
  />
</template>
