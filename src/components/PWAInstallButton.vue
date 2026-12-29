<script setup lang="ts">
import { ref } from 'vue';
import { Download, X } from 'lucide-vue-next';
import { usePWAInstall } from '@/src/composables/usePWAInstall';

withDefaults(
  defineProps<{
    compact?: boolean;
  }>(),
  {
    compact: false,
  }
);

const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
const showIOSGuide = ref(false);
</script>

<template>
  <template v-if="!isInstalled">
    <!-- Chromium / Android / Desktop direct install -->
    <button
      v-if="isInstallable"
      type="button"
      @click="install"
      class="inline-flex items-center justify-center gap-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
      :class="
        compact
          ? 'w-9 h-9 text-ink-muted hover:text-ink hover:bg-surface-subtle'
          : 'h-9 px-3.5 border border-line-strong bg-surface hover:bg-surface-subtle text-[13px] text-ink'
      "
      title="安装到桌面或主屏幕"
      aria-label="安装应用"
    >
      <Download class="w-4 h-4 shrink-0" />
      <span v-if="!compact">安装应用</span>
    </button>

    <!-- iOS Safari guided install -->
    <button
      v-else-if="isIOS"
      type="button"
      @click="showIOSGuide = true"
      class="inline-flex items-center justify-center gap-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
      :class="
        compact
          ? 'w-9 h-9 text-ink-muted hover:text-ink hover:bg-surface-subtle'
          : 'h-9 px-3.5 border border-line-strong bg-surface hover:bg-surface-subtle text-[13px] text-ink'
      "
      title="添加到主屏幕"
      aria-label="添加到主屏幕"
    >
      <Download class="w-4 h-4 shrink-0" />
      <span v-if="!compact">添加到主屏幕</span>
    </button>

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
          v-if="showIOSGuide"
          class="fixed inset-0 z-[105] bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          @click.self="showIOSGuide = false"
        >
          <div class="w-full max-w-[360px] bg-surface border border-line-strong rounded-xl shadow-xl p-5 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-[15px] font-semibold text-ink">添加到主屏幕</h3>
              <button
                type="button"
                @click="showIOSGuide = false"
                class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-subtle cursor-pointer"
                aria-label="关闭"
              >
                <X class="w-4 h-4" />
              </button>
            </div>
            <ol class="text-[13.5px] text-ink-muted leading-relaxed space-y-2 list-decimal pl-5">
              <li>点击浏览器工具栏底部的<span class="text-ink font-medium">分享</span>按钮。</li>
              <li>向下滑动并选择<span class="text-ink font-medium">添加到主屏幕</span>。</li>
              <li>点击右上角<span class="text-ink font-medium">添加</span>，即可像应用一样打开。</li>
            </ol>
            <button
              type="button"
              @click="showIOSGuide = false"
              class="w-full h-9 rounded-lg bg-accent hover:bg-accent-hover text-white text-[13.5px] font-medium transition-colors cursor-pointer"
            >
              知道了
            </button>
          </div>
        </div>
      </Transition>
    </Teleport>
  </template>
</template>
