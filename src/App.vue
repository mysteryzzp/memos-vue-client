<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  AlertCircle,
  Loader2,
  Menu,
  Moon,
  RotateCw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-vue-next';
import ConfirmDeleteModal from '@/src/components/ConfirmDeleteModal.vue';
import ConnectionScreen from '@/src/components/ConnectionScreen.vue';
import ImageLightbox from '@/src/components/ImageLightbox.vue';
import MemoCard from '@/src/components/MemoCard.vue';
import MemoComposer from '@/src/components/MemoComposer.vue';
import OfflineBanner from '@/src/components/OfflineBanner.vue';
import PWAInstallButton from '@/src/components/PWAInstallButton.vue';
import SettingsModal from '@/src/components/SettingsModal.vue';
import SidebarNav from '@/src/components/SidebarNav.vue';
import ToastContainer from '@/src/components/ToastContainer.vue';
import { useMemosStore } from '@/src/composables/useMemosStore';
import { useTheme } from '@/src/composables/useTheme';
import { pushToast } from '@/src/composables/useToast';
import type { MemoItem, MemoVisibility } from '@/src/types/memos';

const store = useMemosStore();
const { theme, toggleTheme } = useTheme();

const mobileSidebarOpen = ref(false);
const settingsOpen = ref(false);
const searchDraft = ref('');
const publishing = ref(false);
const composerRef = ref<{ resetAfterCreate: () => void; focus: () => void } | null>(null);
const pendingDeleteMemo = ref<MemoItem | null>(null);
const deleting = ref(false);

let searchTimer: number | null = null;

watch(
  () => store.search.value,
  (val) => {
    if (val !== searchDraft.value) {
      searchDraft.value = val;
    }
  }
);

function handleSearchInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  searchDraft.value = value;
  if (searchTimer !== null) {
    window.clearTimeout(searchTimer);
  }
  searchTimer = window.setTimeout(() => {
    store.setSearch(value);
  }, 320);
}

function clearSearch() {
  if (searchTimer !== null) {
    window.clearTimeout(searchTimer);
  }
  searchDraft.value = '';
  store.setSearch('');
}

const sectionHeading = computed(() => {
  if (store.selectedTag.value) return `#${store.selectedTag.value}`;
  if (store.selectedDate.value) return `${store.selectedDate.value}`;
  if (store.section.value === 'pinned') return '置顶笔记';
  if (store.section.value === 'archived') return '归档';
  return '全部笔记';
});

const emptyStateMessage = computed(() => {
  if (store.hasActiveFilters.value) {
    return '没有找到符合当前筛选条件的笔记。';
  }
  if (store.section.value === 'pinned') {
    return '暂无置顶笔记，可在任意笔记菜单中选择「置顶」。';
  }
  if (store.section.value === 'archived') {
    return '归档为空，归档后的笔记会保存在这里并可随时恢复。';
  }
  return '还没有笔记，在上方写下第一条想法吧。';
});

async function handleCreateMemo(payload: {
  content: string;
  visibility: MemoVisibility;
  newFiles: File[];
}) {
  publishing.value = true;
  try {
    await store.createMemoWithAttachments({
      content: payload.content,
      visibility: payload.visibility,
      files: payload.newFiles,
    });
    composerRef.value?.resetAfterCreate();
  } catch (error) {
    pushToast(error instanceof Error ? error.message : '发布失败', 'error');
  } finally {
    publishing.value = false;
  }
}

async function handleConfirmDelete() {
  const target = pendingDeleteMemo.value;
  if (!target) return;
  deleting.value = true;
  try {
    await store.deleteMemoPermanently(target);
    pendingDeleteMemo.value = null;
  } catch (error) {
    pushToast(error instanceof Error ? error.message : '删除失败', 'error');
  } finally {
    deleting.value = false;
  }
}

onMounted(() => {
  void store.bootstrapConnection();
});

onBeforeUnmount(() => {
  if (searchTimer !== null) {
    window.clearTimeout(searchTimer);
  }
});
</script>

<template>
  <div class="min-h-screen bg-canvas text-ink">
    <!-- Bootstrapping stored session -->
    <div
      v-if="!store.initialized.value"
      class="min-h-screen flex items-center justify-center"
    >
      <Loader2 class="w-5 h-5 animate-spin text-ink-subtle" />
    </div>

    <!-- Unconfigured / Disconnected: Pure frontend direct setup screen (NO mock data) -->
    <ConnectionScreen v-else-if="!store.isConnected.value" />

    <!-- Main Workspace -->
    <div v-else class="min-h-screen flex flex-col">
      <!-- Single-row 3-zone top bar -->
      <header
        class="sticky top-0 z-30 h-14 bg-canvas/92 backdrop-blur-sm border-b border-line px-4 lg:px-5 flex items-center justify-between gap-4 sm:gap-8"
      >
        <!-- Zone 1: Brand wordmark (single element) -->
        <div class="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            @click="mobileSidebarOpen = true"
            class="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
            aria-label="打开侧栏"
          >
            <Menu class="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            @click="store.setSection('all', true)"
            class="font-serif text-[19px] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            纸笺
          </button>
        </div>

        <!-- Zone 2: Live search input -->
        <div class="flex-1 max-w-[460px] min-w-0">
          <div class="relative">
            <Search
              class="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              :value="searchDraft"
              type="search"
              placeholder="搜索笔记内容…"
              aria-label="搜索笔记内容"
              @input="handleSearchInput"
              class="w-full h-9 pl-9 pr-8 rounded-lg bg-surface border border-line text-[13.5px] text-ink placeholder:text-ink-subtle focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-colors"
            />
            <button
              v-if="searchDraft"
              type="button"
              @click="clearSearch"
              class="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded text-ink-subtle hover:text-ink cursor-pointer"
              aria-label="清除搜索"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <!-- Zone 3: Install, Theme switch & Account settings -->
        <div class="flex items-center gap-1 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            @click="toggleTheme"
            class="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
            :title="theme === 'dark' ? '切换浅色纸感' : '切换深色夜读'"
            :aria-label="theme === 'dark' ? '切换浅色纸感' : '切换深色夜读'"
          >
            <Sun v-if="theme === 'dark'" class="w-[18px] h-[18px]" />
            <Moon v-else class="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            @click="settingsOpen = true"
            class="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
            title="连接与账号"
            aria-label="连接与账号"
          >
            <Settings class="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      <!-- Workspace Body -->
      <div class="flex-1 flex w-full max-w-[1440px] mx-auto">
        <SidebarNav
          :mobile-open="mobileSidebarOpen"
          @close-mobile="mobileSidebarOpen = false"
        />

        <main class="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 pb-16">
          <div class="max-w-[740px] mx-auto space-y-5">
            <!-- Composer only shown in active normal timeline -->
            <MemoComposer
              v-if="store.section.value === 'all' && !store.hasActiveFilters.value"
              ref="composerRef"
              mode="create"
              submit-label="发布"
              :submitting="publishing"
              @submit="handleCreateMemo"
            />

            <!-- Section / Active Filter bar -->
            <div class="flex items-center justify-between gap-3 pt-1">
              <div class="flex items-center gap-2 min-w-0 text-[13.5px]">
                <h1 class="font-semibold text-ink truncate">
                  {{ sectionHeading }}
                </h1>
                <span
                  v-if="store.section.value === 'archived'"
                  class="text-[12px] text-ink-subtle whitespace-nowrap"
                >
                  · 已归档
                </span>
                <span
                  v-else-if="store.hasActiveFilters.value"
                  class="text-[12px] text-ink-subtle font-mono tabular-nums whitespace-nowrap"
                >
                  · {{ store.memos.value.length }} 条
                </span>
              </div>

              <div class="flex items-center gap-3 shrink-0 text-[12.5px]">
                <button
                  v-if="store.hasActiveFilters.value"
                  type="button"
                  @click="store.clearFilters()"
                  class="text-accent hover:underline cursor-pointer whitespace-nowrap"
                >
                  清除筛选
                </button>
                <button
                  type="button"
                  @click="store.refreshAll()"
                  class="inline-flex items-center gap-1 text-ink-subtle hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
                  title="刷新笔记列表"
                >
                  <RotateCw
                    class="w-3.5 h-3.5"
                    :class="{ 'animate-spin': store.loading.value }"
                  />
                  <span class="hidden sm:inline">刷新</span>
                </button>
              </div>
            </div>

            <!-- Active secondary filter indicators (unboxed inline text) -->
            <div
              v-if="store.selectedTag.value && store.selectedDate.value"
              class="flex items-center gap-2 text-[12px] text-ink-muted"
            >
              <span>标签 #{{ store.selectedTag.value }}</span>
              <span aria-hidden="true">·</span>
              <span class="font-mono tabular-nums">日期 {{ store.selectedDate.value }}</span>
            </div>

            <!-- Error banner -->
            <div
              v-if="store.listError.value"
              role="alert"
              class="flex items-start justify-between gap-3 p-4 rounded-xl bg-danger-soft text-danger text-[13.5px]"
            >
              <div class="flex items-start gap-2.5 min-w-0">
                <AlertCircle class="w-4 h-4 mt-0.5 shrink-0" />
                <span class="leading-relaxed">{{ store.listError.value }}</span>
              </div>
              <button
                type="button"
                @click="store.fetchMemos(true)"
                class="shrink-0 text-[12.5px] font-medium underline cursor-pointer whitespace-nowrap"
              >
                重试
              </button>
            </div>

            <!-- Loading skeleton -->
            <div v-if="store.loading.value" class="space-y-4">
              <div
                v-for="i in 3"
                :key="i"
                class="bg-surface border border-line rounded-xl px-5 py-4 space-y-3 animate-pulse"
              >
                <div class="h-3 w-28 rounded bg-surface-subtle" />
                <div class="h-4 w-5/6 rounded bg-surface-subtle" />
                <div class="h-4 w-2/3 rounded bg-surface-subtle" />
              </div>
            </div>

            <!-- Populated Memo feed -->
            <div v-else-if="store.memos.value.length > 0" class="space-y-3.5">
              <MemoCard
                v-for="memo in store.memos.value"
                :key="memo.name"
                :memo="memo"
                @request-delete="pendingDeleteMemo = $event"
              />

              <!-- Pagination -->
              <div v-if="store.nextPageToken.value" class="pt-3 flex justify-center">
                <button
                  type="button"
                  :disabled="store.loadingMore.value"
                  @click="store.fetchMemos(false)"
                  class="inline-flex items-center justify-center gap-2 h-9 px-5 rounded-lg border border-line-strong bg-surface hover:bg-surface-subtle disabled:opacity-60 text-[13px] text-ink transition-colors cursor-pointer"
                >
                  <Loader2 v-if="store.loadingMore.value" class="w-3.5 h-3.5 animate-spin" />
                  <span>{{ store.loadingMore.value ? '加载中…' : '加载更多' }}</span>
                </button>
              </div>
              <p v-else class="pt-4 text-center text-[12px] text-ink-subtle">
                已显示全部内容
              </p>
            </div>

            <!-- Empty state -->
            <div
              v-else-if="!store.listError.value"
              class="py-14 px-6 text-center rounded-xl border border-dashed border-line-strong bg-surface/50 space-y-3"
            >
              <p class="font-serif text-[17px] text-ink">
                {{ store.hasActiveFilters.value ? '无匹配笔记' : '暂无内容' }}
              </p>
              <p class="text-[13.5px] text-ink-muted">
                {{ emptyStateMessage }}
              </p>
              <div class="pt-1">
                <button
                  v-if="store.hasActiveFilters.value"
                  type="button"
                  @click="store.clearFilters()"
                  class="h-8 px-4 rounded-lg border border-line-strong bg-surface hover:bg-surface-subtle text-[13px] text-ink cursor-pointer"
                >
                  清除筛选
                </button>
                <button
                  v-else-if="store.section.value !== 'all'"
                  type="button"
                  @click="store.setSection('all')"
                  class="h-8 px-4 rounded-lg border border-line-strong bg-surface hover:bg-surface-subtle text-[13px] text-ink cursor-pointer"
                >
                  返回全部笔记
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>

    <!-- Global Overlays -->
    <ImageLightbox />
    <SettingsModal :open="settingsOpen" @close="settingsOpen = false" />
    <ConfirmDeleteModal
      :memo="pendingDeleteMemo"
      :deleting="deleting"
      @cancel="pendingDeleteMemo = null"
      @confirm="handleConfirmDelete"
    />
    <OfflineBanner />
    <ToastContainer />
  </div>
</template>
