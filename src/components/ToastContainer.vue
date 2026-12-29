<script setup lang="ts">
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-vue-next';
import { useToast } from '@/src/composables/useToast';

const { toasts, dismissToast } = useToast();
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed bottom-5 right-5 z-[110] flex flex-col gap-2 max-w-[340px] w-[calc(100vw-2.5rem)] pointer-events-none"
      aria-live="polite"
    >
      <TransitionGroup
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 translate-y-1"
      >
        <div
          v-for="item in toasts"
          :key="item.id"
          class="pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-surface border border-line-strong shadow-lg text-[13px] text-ink"
        >
          <CheckCircle2
            v-if="item.type === 'success'"
            class="w-4 h-4 mt-0.5 text-accent shrink-0"
          />
          <AlertCircle
            v-else-if="item.type === 'error'"
            class="w-4 h-4 mt-0.5 text-danger shrink-0"
          />
          <Info v-else class="w-4 h-4 mt-0.5 text-ink-subtle shrink-0" />
          <span class="flex-1 leading-snug">{{ item.text }}</span>
          <button
            type="button"
            @click="dismissToast(item.id)"
            class="text-ink-subtle hover:text-ink cursor-pointer"
            aria-label="关闭提示"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
