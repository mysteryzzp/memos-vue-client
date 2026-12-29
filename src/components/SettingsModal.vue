<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { LogOut, RefreshCw, X } from 'lucide-vue-next';
import PWAInstallButton from './PWAInstallButton.vue';
import { useMemosStore } from '@/src/composables/useMemosStore';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const store = useMemosStore();

const maskedToken = computed(() => {
  const raw = store.token.value;
  if (!raw) return '—';
  if (raw.length <= 16) return `${raw.slice(0, 4)}••••`;
  return `${raw.slice(0, 12)}••••••${raw.slice(-4)}`;
});

async function handleRefresh() {
  emit('close');
  await store.refreshAll();
}

function handleDisconnect() {
  emit('close');
  store.disconnect();
}

function handleKeydown(event: KeyboardEvent) {
  if (props.open && event.key === 'Escape') {
    emit('close');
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
        v-if="open"
        class="fixed inset-0 z-[90] bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
        @click.self="emit('close')"
      >
        <div class="w-full max-w-[440px] bg-surface border border-line-strong rounded-xl shadow-xl overflow-hidden">
          <div class="flex items-center justify-between px-5 py-4 border-b border-line">
            <h2 class="text-[15px] font-semibold text-ink">连接与账号</h2>
            <button
              type="button"
              @click="emit('close')"
              class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-subtle cursor-pointer"
              aria-label="关闭设置"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <div class="p-5 space-y-4 text-[13.5px]">
            <div class="space-y-3 divide-y divide-line">
              <div class="flex items-center justify-between gap-4 pb-3">
                <span class="text-ink-subtle shrink-0">当前账号</span>
                <span class="text-ink font-medium truncate">
                  {{ store.user.value?.displayName || store.user.value?.username || '—' }}
                  <span v-if="store.user.value?.username" class="text-ink-subtle font-mono font-normal text-[12px] ml-1">
                    @{{ store.user.value.username }}
                  </span>
                </span>
              </div>

              <div class="flex items-center justify-between gap-4 py-3">
                <span class="text-ink-subtle shrink-0">服务器地址</span>
                <span class="font-mono text-[12.5px] text-ink truncate">
                  {{ store.serverUrl.value }}
                </span>
              </div>

              <div class="flex items-center justify-between gap-4 pt-3">
                <span class="text-ink-subtle shrink-0">访问令牌</span>
                <span class="font-mono text-[12.5px] text-ink-muted truncate">
                  {{ maskedToken }}
                </span>
              </div>
            </div>

            <p class="text-[12px] text-ink-subtle leading-relaxed pt-1">
              所有笔记、归档与恢复都会实时同步到你的 Memos 账号，访问令牌仅保存在当前浏览器中。
            </p>
          </div>

          <div class="flex items-center justify-between gap-3 px-5 py-3.5 bg-canvas border-t border-line">
            <div class="flex items-center gap-2">
              <button
                type="button"
                @click="handleRefresh"
                class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-line-strong bg-surface hover:bg-surface-subtle text-[13px] text-ink transition-colors cursor-pointer"
              >
                <RefreshCw class="w-3.5 h-3.5" />
                <span>立即同步</span>
              </button>
              <PWAInstallButton />
            </div>

            <button
              type="button"
              @click="handleDisconnect"
              class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-danger-soft hover:bg-danger text-danger hover:text-white text-[13px] font-medium transition-colors cursor-pointer"
            >
              <LogOut class="w-3.5 h-3.5" />
              <span>断开连接</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
