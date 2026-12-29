<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, watch } from 'vue';
import { Download, FileText, ImageOff, Loader2 } from 'lucide-vue-next';
import { useMemosStore } from '@/src/composables/useMemosStore';
import { getCachedAttachmentUrl, resolveAttachmentUrl } from '@/src/composables/useMediaCache';
import type { AttachmentItem } from '@/src/types/memos';
import { formatFileSize, isImageAttachment } from '@/src/utils/format';
import { pushToast } from '@/src/composables/useToast';

const props = defineProps<{
  attachments: AttachmentItem[];
}>();

const store = useMemosStore();

const imageAttachments = computed(() => props.attachments.filter(isImageAttachment));
const fileAttachments = computed(() => props.attachments.filter((a) => !isImageAttachment(a)));

const resolvedUrls = reactive<Record<string, string>>({});
const loadingMap = reactive<Record<string, boolean>>({});
const errorMap = reactive<Record<string, boolean>>({});

let disposed = false;

async function loadImageUrl(attachment: AttachmentItem) {
  const api = store.client.value;
  if (!api) return;
  const key = attachment.name || attachment.filename;

  const cached = getCachedAttachmentUrl(api, attachment);
  if (cached) {
    resolvedUrls[key] = cached;
    loadingMap[key] = false;
    errorMap[key] = false;
    return;
  }

  loadingMap[key] = true;
  errorMap[key] = false;
  try {
    const url = await resolveAttachmentUrl(api, attachment);
    if (!disposed) {
      resolvedUrls[key] = url;
    }
  } catch {
    if (!disposed) {
      errorMap[key] = true;
    }
  } finally {
    if (!disposed) {
      loadingMap[key] = false;
    }
  }
}

watch(
  imageAttachments,
  (list) => {
    for (const item of list) {
      const key = item.name || item.filename;
      if (!resolvedUrls[key] && !loadingMap[key]) {
        void loadImageUrl(item);
      }
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  disposed = true;
});

function getGridClass(count: number): string {
  if (count === 1) return 'grid-cols-1 max-w-[460px]';
  if (count === 2) return 'grid-cols-2';
  return 'grid-cols-2 sm:grid-cols-3';
}

function handleOpenImage(index: number) {
  store.openLightbox(imageAttachments.value, index);
}

async function handleDownload(attachment: AttachmentItem) {
  const api = store.client.value;
  if (!api) return;
  try {
    const url = await resolveAttachmentUrl(api, attachment);
    const link = document.createElement('a');
    link.href = url;
    link.download = attachment.filename || 'attachment';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch {
    pushToast(`下载「${attachment.filename}」失败`, 'error');
  }
}
</script>

<template>
  <div v-if="attachments.length > 0" class="mt-3.5 space-y-2.5">
    <!-- Image grid -->
    <div v-if="imageAttachments.length > 0" class="grid gap-2" :class="getGridClass(imageAttachments.length)">
      <button
        v-for="(img, idx) in imageAttachments"
        :key="img.name || img.filename"
        type="button"
        @click="handleOpenImage(idx)"
        class="group relative overflow-hidden rounded-lg border border-line bg-surface-subtle text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-zoom-in"
        :class="imageAttachments.length === 1 ? 'max-h-[360px]' : 'aspect-[4/3]'"
      >
        <img
          v-if="resolvedUrls[img.name || img.filename]"
          :src="resolvedUrls[img.name || img.filename]"
          :alt="img.filename"
          referrerpolicy="no-referrer"
          class="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          :class="imageAttachments.length === 1 ? 'max-h-[360px] object-contain bg-surface-subtle' : ''"
          @error="errorMap[img.name || img.filename] = true"
        />
        <div
          v-else-if="errorMap[img.name || img.filename]"
          class="w-full h-full min-h-[120px] flex flex-col items-center justify-center gap-1.5 p-3 text-ink-subtle"
        >
          <ImageOff class="w-5 h-5" />
          <span class="text-[12px] truncate max-w-full">{{ img.filename }}</span>
        </div>
        <div
          v-else
          class="w-full h-full min-h-[120px] flex items-center justify-center text-ink-subtle"
        >
          <Loader2 class="w-4 h-4 animate-spin" />
        </div>
      </button>
    </div>

    <!-- Non-image attachments -->
    <div v-if="fileAttachments.length > 0" class="flex flex-wrap gap-2">
      <button
        v-for="file in fileAttachments"
        :key="file.name || file.filename"
        type="button"
        @click="handleDownload(file)"
        class="inline-flex items-center gap-2 max-w-full px-3 py-2 rounded-lg border border-line bg-canvas hover:bg-surface-subtle text-[12.5px] text-ink transition-colors cursor-pointer"
      >
        <FileText class="w-4 h-4 text-ink-subtle shrink-0" />
        <span class="truncate max-w-[240px]">{{ file.filename }}</span>
        <span v-if="formatFileSize(file.size)" class="font-mono text-[11px] tabular-nums text-ink-subtle shrink-0">
          {{ formatFileSize(file.size) }}
        </span>
        <Download class="w-3.5 h-3.5 text-ink-subtle shrink-0" />
      </button>
    </div>
  </div>
</template>
