<script setup lang="ts">
import { WifiOff } from 'lucide-vue-next';
import { useOnlineStatus } from '@/src/composables/useOnlineStatus';

const { isOnline } = useOnlineStatus();
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-1"
    >
      <div
        v-if="!isOnline"
        role="status"
        class="fixed bottom-5 left-5 z-[105] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface border border-line-strong shadow-lg text-[12.5px] text-ink-muted"
      >
        <WifiOff class="w-3.5 h-3.5 text-ink-subtle shrink-0" />
        <span>当前处于离线状态，恢复网络后可继续同步</span>
      </div>
    </Transition>
  </Teleport>
</template>
