<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { FileText, Globe, Loader2, Lock, Paperclip, Users, X } from 'lucide-vue-next';
import MarkdownContent from './MarkdownContent.vue';
import type { AttachmentItem, MemoVisibility } from '@/src/types/memos';
import { formatFileSize } from '@/src/utils/format';

const props = withDefaults(
  defineProps<{
    mode?: 'create' | 'edit';
    initialContent?: string;
    initialVisibility?: MemoVisibility;
    initialAttachments?: AttachmentItem[];
    submitLabel?: string;
    placeholder?: string;
    submitting?: boolean;
  }>(),
  {
    mode: 'create',
    initialContent: '',
    initialVisibility: 'PRIVATE',
    initialAttachments: () => [],
    submitLabel: '发布',
    placeholder: '记下此刻的想法，支持纯文本 Markdown 与 #标签…',
    submitting: false,
  }
);

const emit = defineEmits<{
  (
    e: 'submit',
    payload: {
      content: string;
      visibility: MemoVisibility;
      newFiles: File[];
      keptAttachments: AttachmentItem[];
      attachmentsChanged: boolean;
    }
  ): void;
  (e: 'cancel'): void;
}>();

const content = ref(props.initialContent);
const visibility = ref<MemoVisibility>(props.initialVisibility);
const keptAttachments = ref<AttachmentItem[]>([...props.initialAttachments]);
const attachmentsChanged = ref(false);
const activeTab = ref<'write' | 'preview'>('write');
const isDragging = ref(false);

interface PendingFile {
  id: string;
  file: File;
  previewUrl: string | null;
}

const pendingFiles = ref<PendingFile[]>([]);
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);

watch(
  () => props.initialContent,
  (val) => {
    if (props.mode === 'edit') content.value = val;
  }
);

const canSubmit = computed(
  () =>
    !props.submitting &&
    (content.value.trim().length > 0 ||
      pendingFiles.value.length > 0 ||
      keptAttachments.value.length > 0)
);

const visibilityOptions: Array<{ value: MemoVisibility; label: string; icon: typeof Lock }> = [
  { value: 'PRIVATE', label: '私有', icon: Lock },
  { value: 'PROTECTED', label: '登录可见', icon: Users },
  { value: 'PUBLIC', label: '公开', icon: Globe },
];

const currentVisibilityOption = computed(
  () => visibilityOptions.find((o) => o.value === visibility.value) ?? visibilityOptions[0]
);

function adjustHeight() {
  const el = textareaRef.value;
  if (!el) return;
  el.style.height = 'auto';
  const minHeight = props.mode === 'edit' ? 110 : 88;
  el.style.height = `${Math.max(minHeight, Math.min(el.scrollHeight, 440))}px`;
}

watch(content, () => {
  void nextTick(adjustHeight);
});

watch(activeTab, (tab) => {
  if (tab === 'write') {
    void nextTick(() => {
      adjustHeight();
      textareaRef.value?.focus();
    });
  }
});

function addFiles(fileList: FileList | File[]) {
  const files = Array.from(fileList);
  for (const file of files) {
    const isImage = file.type.startsWith('image/');
    pendingFiles.value.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: isImage ? URL.createObjectURL(file) : null,
    });
  }
}

function removePendingFile(id: string) {
  const target = pendingFiles.value.find((item) => item.id === id);
  if (target?.previewUrl) {
    URL.revokeObjectURL(target.previewUrl);
  }
  pendingFiles.value = pendingFiles.value.filter((item) => item.id !== id);
}

function removeKeptAttachment(name: string) {
  keptAttachments.value = keptAttachments.value.filter((item) => item.name !== name);
  attachmentsChanged.value = true;
}

function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    addFiles(input.files);
    input.value = '';
  }
}

function handlePaste(event: ClipboardEvent) {
  const items = event.clipboardData?.items;
  if (!items) return;
  const pastedFiles: File[] = [];
  for (const item of Array.from(items)) {
    if (item.kind === 'file') {
      const f = item.getAsFile();
      if (f) pastedFiles.push(f);
    }
  }
  if (pastedFiles.length > 0) {
    addFiles(pastedFiles);
  }
}

function handleDrop(event: DragEvent) {
  isDragging.value = false;
  if (event.dataTransfer?.files?.length) {
    addFiles(event.dataTransfer.files);
  }
}

function handleKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    handleSubmit();
    return;
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    const el = textareaRef.value;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    content.value = `${content.value.slice(0, start)}  ${content.value.slice(end)}`;
    void nextTick(() => {
      el.selectionStart = el.selectionEnd = start + 2;
    });
  }
  if (event.key === 'Escape' && props.mode === 'edit') {
    emit('cancel');
  }
}

function resetAfterCreate() {
  for (const item of pendingFiles.value) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  }
  content.value = '';
  pendingFiles.value = [];
  keptAttachments.value = [];
  attachmentsChanged.value = false;
  activeTab.value = 'write';
  void nextTick(adjustHeight);
}

function handleSubmit() {
  if (!canSubmit.value) return;
  emit('submit', {
    content: content.value,
    visibility: visibility.value,
    newFiles: pendingFiles.value.map((p) => p.file),
    keptAttachments: [...keptAttachments.value],
    attachmentsChanged: attachmentsChanged.value,
  });
}

defineExpose({ resetAfterCreate, focus: () => textareaRef.value?.focus() });

onMounted(() => {
  void nextTick(() => {
    adjustHeight();
    if (props.mode === 'edit') {
      textareaRef.value?.focus();
    }
  });
});

onBeforeUnmount(() => {
  for (const item of pendingFiles.value) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  }
});
</script>

<template>
  <div
    class="bg-surface border rounded-xl transition-colors"
    :class="[
      isDragging
        ? 'border-accent ring-2 ring-accent/20'
        : 'border-line focus-within:border-line-strong',
    ]"
    @dragover.prevent="isDragging = true"
    @dragleave.prevent="isDragging = false"
    @drop.prevent="handleDrop"
  >
    <!-- Minimal top tabs: pure text Edit / Preview (NO rich text toolbar) -->
    <div class="flex items-center justify-between px-4 pt-3 pb-1">
      <div class="inline-flex items-center gap-4 text-[12.5px]">
        <button
          type="button"
          @click="activeTab = 'write'"
          class="pb-1 transition-colors cursor-pointer whitespace-nowrap border-b-[1.5px]"
          :class="
            activeTab === 'write'
              ? 'text-ink font-medium border-accent'
              : 'text-ink-subtle hover:text-ink border-transparent'
          "
        >
          编辑
        </button>
        <button
          type="button"
          @click="activeTab = 'preview'"
          class="pb-1 transition-colors cursor-pointer whitespace-nowrap border-b-[1.5px]"
          :class="
            activeTab === 'preview'
              ? 'text-ink font-medium border-accent'
              : 'text-ink-subtle hover:text-ink border-transparent'
          "
        >
          预览
        </button>
      </div>

      <span class="hidden sm:inline text-[11.5px] text-ink-subtle">
        Markdown 纯文本 · Ctrl+Enter {{ mode === 'edit' ? '保存' : '发布' }}
      </span>
    </div>

    <!-- Body -->
    <div class="px-4 py-2">
      <textarea
        v-show="activeTab === 'write'"
        ref="textareaRef"
        v-model="content"
        :placeholder="placeholder"
        rows="3"
        @paste="handlePaste"
        @keydown="handleKeydown"
        class="w-full resize-none bg-transparent text-[15px] leading-[1.7] text-ink placeholder:text-ink-subtle focus:outline-none min-h-[88px]"
      />
      <div
        v-if="activeTab === 'preview'"
        class="min-h-[88px] py-1"
      >
        <MarkdownContent v-if="content.trim()" :content="content" />
        <p v-else class="text-[13.5px] text-ink-subtle">暂无可预览的内容</p>
      </div>

      <!-- Existing kept attachments (edit mode) & pending upload files -->
      <div
        v-if="keptAttachments.length > 0 || pendingFiles.length > 0"
        class="flex flex-wrap gap-2 pt-2.5 mt-2 border-t border-line"
      >
        <div
          v-for="item in keptAttachments"
          :key="item.name"
          class="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-lg bg-canvas border border-line text-[12px] text-ink"
        >
          <FileText class="w-3.5 h-3.5 text-ink-subtle shrink-0" />
          <span class="truncate max-w-[160px]">{{ item.filename }}</span>
          <button
            type="button"
            @click="removeKeptAttachment(item.name)"
            class="w-5 h-5 inline-flex items-center justify-center rounded hover:bg-surface-subtle text-ink-subtle hover:text-danger cursor-pointer"
            aria-label="移除附件"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          v-for="pending in pendingFiles"
          :key="pending.id"
          class="inline-flex items-center gap-2 pl-1.5 pr-1.5 py-1 rounded-lg bg-accent-soft border border-accent/20 text-[12px] text-ink"
        >
          <img
            v-if="pending.previewUrl"
            :src="pending.previewUrl"
            :alt="pending.file.name"
            class="w-7 h-7 rounded object-cover shrink-0"
          />
          <FileText v-else class="w-3.5 h-3.5 text-accent shrink-0 ml-1" />
          <span class="truncate max-w-[140px]">{{ pending.file.name }}</span>
          <span class="font-mono text-[10.5px] tabular-nums text-ink-subtle shrink-0">
            {{ formatFileSize(pending.file.size) }}
          </span>
          <button
            type="button"
            @click="removePendingFile(pending.id)"
            class="w-5 h-5 inline-flex items-center justify-center rounded hover:bg-line text-ink-subtle hover:text-danger cursor-pointer"
            aria-label="取消上传文件"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Footer action row -->
    <div class="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-line">
      <div class="flex items-center gap-1.5 min-w-0">
        <input
          ref="fileInputRef"
          type="file"
          multiple
          class="hidden"
          @change="handleFileSelect"
        />
        <button
          type="button"
          @click="fileInputRef?.click()"
          class="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12.5px] text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer whitespace-nowrap"
          title="上传附件或图片（也支持粘贴或拖拽）"
        >
          <Paperclip class="w-4 h-4 shrink-0" />
          <span>附件</span>
        </button>

        <div class="relative inline-flex items-center">
          <component
            :is="currentVisibilityOption.icon"
            class="w-3.5 h-3.5 text-ink-subtle absolute left-2.5 pointer-events-none"
          />
          <select
            v-model="visibility"
            aria-label="可见性"
            class="h-8 pl-7 pr-2.5 rounded-lg text-[12.5px] text-ink-muted hover:text-ink hover:bg-surface-subtle bg-transparent focus:outline-none focus-visible:ring-1 focus-visible:ring-accent cursor-pointer"
          >
            <option
              v-for="opt in visibilityOptions"
              :key="opt.value"
              :value="opt.value"
              class="bg-surface text-ink"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <button
          v-if="mode === 'edit'"
          type="button"
          :disabled="submitting"
          @click="emit('cancel')"
          class="h-8 px-3 rounded-lg text-[13px] text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer whitespace-nowrap"
        >
          取消
        </button>
        <button
          type="button"
          :disabled="!canSubmit"
          @click="handleSubmit"
          class="inline-flex items-center justify-center gap-1.5 h-8 px-4 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed text-white text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          <Loader2 v-if="submitting" class="w-3.5 h-3.5 animate-spin" />
          <span>{{ submitLabel }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
