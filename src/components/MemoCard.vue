<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  Archive,
  ArchiveRestore,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-vue-next';
import AttachmentGallery from './AttachmentGallery.vue';
import MarkdownContent from './MarkdownContent.vue';
import MemoComposer from './MemoComposer.vue';
import { useMemosStore } from '@/src/composables/useMemosStore';
import { pushToast } from '@/src/composables/useToast';
import type { AttachmentItem, MemoItem, MemoVisibility } from '@/src/types/memos';
import {
  formatFullTimestamp,
  formatRelativeTime,
  getMemoTimestamp,
  getVisibilityLabel,
} from '@/src/utils/format';

const props = defineProps<{
  memo: MemoItem;
}>();

const emit = defineEmits<{
  (e: 'request-delete', memo: MemoItem): void;
}>();

const store = useMemosStore();

const isEditing = ref(false);
const saving = ref(false);
const menuOpen = ref(false);
const actionBusy = ref(false);
const menuRef = ref<HTMLElement | null>(null);

const isArchived = computed(() => props.memo.state === 'ARCHIVED');
const displayTs = computed(() => getMemoTimestamp(props.memo));
const relativeTime = computed(() => formatRelativeTime(displayTs.value));
const fullTime = computed(() => formatFullTimestamp(displayTs.value));
const visibilityLabel = computed(() => getVisibilityLabel(props.memo.visibility));

function handleOutsideClick(event: MouseEvent) {
  if (menuOpen.value && menuRef.value && !menuRef.value.contains(event.target as Node)) {
    menuOpen.value = false;
  }
}

onMounted(() => {
  document.addEventListener('click', handleOutsideClick);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleOutsideClick);
});

async function handleSaveEdit(payload: {
  content: string;
  visibility: MemoVisibility;
  newFiles: File[];
  keptAttachments: AttachmentItem[];
  attachmentsChanged: boolean;
}) {
  saving.value = true;
  try {
    await store.updateMemoWithAttachments({
      memo: props.memo,
      content: payload.content,
      visibility: payload.visibility,
      keptAttachments: payload.keptAttachments,
      newFiles: payload.newFiles,
      attachmentsChanged: payload.attachmentsChanged,
    });
    isEditing.value = false;
  } catch (error) {
    pushToast(error instanceof Error ? error.message : '保存失败', 'error');
  } finally {
    saving.value = false;
  }
}

async function handleTogglePin() {
  menuOpen.value = false;
  if (actionBusy.value) return;
  actionBusy.value = true;
  try {
    await store.togglePinMemo(props.memo);
  } catch (error) {
    pushToast(error instanceof Error ? error.message : '置顶操作失败', 'error');
  } finally {
    actionBusy.value = false;
  }
}

async function handleArchiveOrRestore() {
  menuOpen.value = false;
  if (actionBusy.value) return;
  actionBusy.value = true;
  try {
    if (isArchived.value) {
      await store.restoreMemo(props.memo);
    } else {
      await store.archiveMemo(props.memo);
    }
  } catch (error) {
    pushToast(error instanceof Error ? error.message : '状态更新失败', 'error');
  } finally {
    actionBusy.value = false;
  }
}

function handleStartEdit() {
  menuOpen.value = false;
  isEditing.value = true;
}

function handleRequestDelete() {
  menuOpen.value = false;
  emit('request-delete', props.memo);
}

function handleToggleTask(payload: { index: number; checked: boolean }) {
  if (isArchived.value) return;
  void store.toggleMemoTask(props.memo, payload.index, payload.checked);
}
</script>

<template>
  <article
    class="group relative bg-surface border border-line rounded-xl px-5 py-4 transition-colors hover:border-line-strong"
  >
    <template v-if="isEditing">
      <MemoComposer
        mode="edit"
        :initial-content="memo.content"
        :initial-visibility="memo.visibility"
        :initial-attachments="memo.attachments ?? []"
        submit-label="保存"
        :submitting="saving"
        @submit="handleSaveEdit"
        @cancel="isEditing = false"
      />
    </template>

    <template v-else>
      <!-- Quiet unboxed metadata row (zero pills) -->
      <header class="flex items-center justify-between gap-3 mb-2.5">
        <div class="flex items-center gap-2 text-[12px] text-ink-subtle min-w-0 truncate">
          <time :datetime="displayTs" :title="fullTime" class="font-mono tabular-nums whitespace-nowrap">
            {{ relativeTime }}
          </time>
          <span aria-hidden="true">·</span>
          <span class="whitespace-nowrap">{{ visibilityLabel }}</span>
          <template v-if="memo.pinned && !isArchived">
            <span aria-hidden="true">·</span>
            <span class="text-accent font-medium whitespace-nowrap">已置顶</span>
          </template>
          <template v-if="isArchived">
            <span aria-hidden="true">·</span>
            <span class="whitespace-nowrap">已归档</span>
          </template>
        </div>

        <!-- Action menu trigger -->
        <div ref="menuRef" class="relative shrink-0">
          <button
            type="button"
            @click.stop="menuOpen = !menuOpen"
            class="w-7 h-7 inline-flex items-center justify-center rounded-md text-ink-subtle hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
            aria-label="更多操作"
          >
            <MoreHorizontal class="w-4 h-4" />
          </button>

          <Transition
            enter-active-class="transition duration-150 ease-out"
            enter-from-class="opacity-0 scale-95"
            enter-to-class="opacity-100 scale-100"
            leave-active-class="transition duration-100 ease-in"
            leave-from-class="opacity-100 scale-100"
            leave-to-class="opacity-0 scale-95"
          >
            <div
              v-if="menuOpen"
              class="absolute right-0 top-8 z-20 w-40 py-1 rounded-lg bg-surface border border-line-strong shadow-lg origin-top-right"
            >
              <button
                v-if="!isArchived"
                type="button"
                @click="handleTogglePin"
                class="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] text-ink hover:bg-surface-subtle transition-colors cursor-pointer text-left"
              >
                <PinOff v-if="memo.pinned" class="w-3.5 h-3.5 text-ink-subtle" />
                <Pin v-else class="w-3.5 h-3.5 text-ink-subtle" />
                <span>{{ memo.pinned ? '取消置顶' : '置顶' }}</span>
              </button>

              <button
                type="button"
                @click="handleStartEdit"
                class="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] text-ink hover:bg-surface-subtle transition-colors cursor-pointer text-left"
              >
                <Pencil class="w-3.5 h-3.5 text-ink-subtle" />
                <span>编辑</span>
              </button>

              <button
                type="button"
                @click="handleArchiveOrRestore"
                class="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] text-ink hover:bg-surface-subtle transition-colors cursor-pointer text-left"
              >
                <ArchiveRestore v-if="isArchived" class="w-3.5 h-3.5 text-ink-subtle" />
                <Archive v-else class="w-3.5 h-3.5 text-ink-subtle" />
                <span>{{ isArchived ? '取消归档' : '归档' }}</span>
              </button>

              <div class="my-1 border-t border-line" />

              <button
                type="button"
                @click="handleRequestDelete"
                class="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] text-danger hover:bg-danger-soft transition-colors cursor-pointer text-left"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>永久删除</span>
              </button>
            </div>
          </Transition>
        </div>
      </header>

      <!-- Content -->
      <MarkdownContent
        v-if="memo.content"
        :content="memo.content"
        :interactive-tasks="!isArchived"
        @click-tag="store.setTag($event)"
        @toggle-task="handleToggleTask"
      />

      <!-- Attachments -->
      <AttachmentGallery
        v-if="memo.attachments && memo.attachments.length > 0"
        :attachments="memo.attachments"
      />
    </template>
  </article>
</template>
