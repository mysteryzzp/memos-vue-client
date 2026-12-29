<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, Download, Loader2, X } from 'lucide-vue-next';
import { useMemosStore } from '@/src/composables/useMemosStore';
import { getCachedAttachmentUrl, resolveAttachmentUrl } from '@/src/composables/useMediaCache';
import { pushToast } from '@/src/composables/useToast';

const store = useMemosStore();

const isOpen = computed(
  () => store.lightboxIndex.value >= 0 && store.lightboxAttachments.value.length > 0
);
const currentAttachment = computed(() =>
  isOpen.value ? store.lightboxAttachments.value[store.lightboxIndex.value] : null
);
const hasMultiple = computed(() => store.lightboxAttachments.value.length > 1);

const imageUrl = ref('');
const loading = ref(false);

watch(
  currentAttachment,
  async (attachment) => {
    if (!attachment || !store.client.value) {
      imageUrl.value = '';
      return;
    }
    const cached = getCachedAttachmentUrl(store.client.value, attachment);
    if (cached) {
      imageUrl.value = cached;
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      imageUrl.value = await resolveAttachmentUrl(store.client.value, attachment);
    } catch {
      imageUrl.value = '';
      pushToast('图片加载失败', 'error');
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);

function goPrev() {
  if (!hasMultiple.value) return;
  const len = store.lightboxAttachments.value.length;
  store.setLightboxIndex((store.lightboxIndex.value - 1 + len) % len);
}

function goNext() {
  if (!hasMultiple.value) return;
  const len = store.lightboxAttachments.value.length;
  store.setLightboxIndex((store.lightboxIndex.value + 1) % len);
}

function handleDownload() {
  if (!imageUrl.value || !currentAttachment.value) return;
  const link = document.createElement('a');
  link.href = imageUrl.value;
  link.download = currentAttachment.value.filename || 'image';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function handleKeydown(event: KeyboardEvent) {
  if (!isOpen.value) return;
  if (event.key === 'Escape') {
    store.closeLightbox();
  } else if (event.key === 'ArrowLeft') {
    goPrev();
  } else if (event.key === 'ArrowRight') {
    goNext();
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
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen && currentAttachment"
        class="fixed inset-0 z-[100] bg-black/88 backdrop-blur-xs flex flex-col"
        @click.self="store.closeLightbox()"
      >
        <!-- Top bar -->
        <div class="flex items-center justify-between px-5 h-14 text-white/90 shrink-0">
          <div class="flex items-center gap-3 min-w-0 text-[13px]">
            <span class="truncate max-w-[50vw]">{{ currentAttachment.filename }}</span>
            <span v-if="hasMultiple" class="font-mono text-[12px] tabular-nums text-white/60">
              {{ store.lightboxIndex.value + 1 }} / {{ store.lightboxAttachments.value.length }}
            </span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              :disabled="!imageUrl"
              @click="handleDownload"
              class="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="下载图片"
            >
              <Download class="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              @click="store.closeLightbox()"
              class="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="关闭预览"
            >
              <X class="w-5 h-5" />
            </button>
          </div>
        </div>

        <!-- Stage -->
        <div
          class="relative flex-1 flex items-center justify-center px-4 pb-6 min-h-0"
          @click.self="store.closeLightbox()"
        >
          <button
            v-if="hasMultiple"
            type="button"
            @click.stop="goPrev"
            class="absolute left-3 sm:left-6 w-10 h-10 inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="上一张"
          >
            <ChevronLeft class="w-5 h-5" />
          </button>

          <Loader2 v-if="loading" class="w-7 h-7 animate-spin text-white/70" />
          <img
            v-else-if="imageUrl"
            :src="imageUrl"
            :alt="currentAttachment.filename"
            referrerpolicy="no-referrer"
            class="max-w-full max-h-full object-contain rounded select-none"
          />

          <button
            v-if="hasMultiple"
            type="button"
            @click.stop="goNext"
            class="absolute right-3 sm:right-6 w-10 h-10 inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="下一张"
          >
            <ChevronRight class="w-5 h-5" />
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
