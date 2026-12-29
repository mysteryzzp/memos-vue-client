<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { Loader2 } from 'lucide-vue-next';
import type { MemoItem } from '@/src/types/memos';

const props = defineProps<{
  memo: MemoItem | null;
  deleting: boolean;
}>();

const emit = defineEmits<{
  (e: 'cancel'): void;
  (e: 'confirm'): void;
}>();

function handleKeydown(event: KeyboardEvent) {
  if (props.memo && event.key === 'Escape' && !props.deleting) {
    emit('cancel');
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-120 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="memo"
        class="fixed inset-0 z-[95] bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
        @click.self="!deleting && emit('cancel')"
      >
        <div
          role="alertdialog"
          aria-modal="true"
          class="w-full max-w-[400px] bg-surface border border-line-strong rounded-xl shadow-xl p-5 space-y-4"
        >
          <div class="space-y-1.5">
            <h2 class="text-[15.5px] font-semibold text-ink">永久删除这条笔记？</h2>
            <p class="text-[13.5px] text-ink-muted leading-relaxed">
              删除后将无法恢复。如果只是暂时不想看到这条笔记，可以先「归档」。
            </p>
          </div>

          <div
            v-if="memo.content"
            class="px-3 py-2.5 rounded-lg bg-canvas border border-line text-[12.5px] text-ink-muted line-clamp-3 leading-relaxed"
          >
            {{ memo.content }}
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              :disabled="deleting"
              @click="emit('cancel')"
              class="h-9 px-4 rounded-lg text-[13px] text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              :disabled="deleting"
              @click="emit('confirm')"
              class="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-danger hover:opacity-90 disabled:opacity-60 text-white text-[13px] font-medium transition-opacity cursor-pointer"
            >
              <Loader2 v-if="deleting" class="w-3.5 h-3.5 animate-spin" />
              <span>永久删除</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
