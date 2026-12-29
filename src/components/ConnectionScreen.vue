<script setup lang="ts">
import { ref, watch } from 'vue';
import { Eye, EyeOff, Loader2, Moon, Sun, AlertCircle } from 'lucide-vue-next';
import PWAInstallButton from './PWAInstallButton.vue';
import { useMemosStore } from '@/src/composables/useMemosStore';
import { useTheme } from '@/src/composables/useTheme';

const store = useMemosStore();
const { theme, toggleTheme } = useTheme();

const urlInput = ref(store.serverUrl.value || '');
const tokenInput = ref(store.token.value || '');
const showToken = ref(false);

watch(
  () => store.serverUrl.value,
  (val) => {
    if (val && !urlInput.value) urlInput.value = val;
  }
);

async function handleSubmit() {
  await store.connect(urlInput.value, tokenInput.value);
}
</script>

<template>
  <div class="min-h-screen bg-canvas text-ink flex flex-col">
    <div class="flex justify-end items-center gap-1 px-6 py-4">
      <PWAInstallButton compact />
      <button
        type="button"
        @click="toggleTheme"
        class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
        :title="theme === 'dark' ? '切换浅色纸感' : '切换深色夜读'"
        :aria-label="theme === 'dark' ? '切换浅色纸感' : '切换深色夜读'"
      >
        <Sun v-if="theme === 'dark'" class="w-[18px] h-[18px]" />
        <Moon v-else class="w-[18px] h-[18px]" />
      </button>
    </div>

    <main class="flex-1 flex items-center justify-center px-5 pb-16">
      <div class="w-full max-w-[440px]">
        <div class="text-center mb-9">
          <h1 class="font-serif text-[34px] font-semibold tracking-tight text-ink leading-tight">
            纸笺
          </h1>
          <p class="mt-2.5 text-[14px] text-ink-muted leading-relaxed">
            连接你的 Memos，安静记录、轻松检索每一条想法。
          </p>
        </div>

        <form
          @submit.prevent="handleSubmit"
          class="bg-surface border border-line rounded-xl p-6 sm:p-7 space-y-5"
        >
          <div class="space-y-2">
            <label for="memos-server-url" class="block text-[13px] font-medium text-ink">
              服务器地址
            </label>
            <input
              id="memos-server-url"
              v-model="urlInput"
              type="url"
              inputmode="url"
              autocomplete="url"
              required
              placeholder="https://memos.example.com"
              class="w-full h-11 px-3.5 rounded-lg bg-canvas border border-line-strong text-[14px] text-ink placeholder:text-ink-subtle focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
            />
            <p class="text-[12px] text-ink-subtle">
              填写你的 Memos 首页地址即可，无需添加其他路径。
            </p>
          </div>

          <div class="space-y-2">
            <label for="memos-token" class="block text-[13px] font-medium text-ink">
              访问令牌
            </label>
            <div class="relative">
              <input
                id="memos-token"
                v-model="tokenInput"
                :type="showToken ? 'text' : 'password'"
                autocomplete="off"
                required
                placeholder="memos_pat_..."
                class="w-full h-11 pl-3.5 pr-11 rounded-lg bg-canvas border border-line-strong text-[14px] font-mono text-ink placeholder:text-ink-subtle placeholder:font-sans focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
              />
              <button
                type="button"
                @click="showToken = !showToken"
                class="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-md text-ink-subtle hover:text-ink transition-colors cursor-pointer"
                :aria-label="showToken ? '隐藏 Token' : '显示 Token'"
              >
                <EyeOff v-if="showToken" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
            <p class="text-[12px] text-ink-subtle">
              在 Memos 的「设置 → 我的账号」中创建；仅保存在当前浏览器本地。
            </p>
          </div>

          <div
            v-if="store.connectError.value"
            role="alert"
            class="flex items-start gap-2.5 p-3.5 rounded-lg bg-danger-soft text-danger text-[13px] leading-relaxed"
          >
            <AlertCircle class="w-4 h-4 mt-0.5 shrink-0" />
            <span>{{ store.connectError.value }}</span>
          </div>

          <button
            type="submit"
            :disabled="store.connecting.value"
            class="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-60 text-white text-[14px] font-medium transition-colors cursor-pointer"
          >
            <Loader2 v-if="store.connecting.value" class="w-4 h-4 animate-spin" />
            <span>{{ store.connecting.value ? '正在连接…' : '连接账号' }}</span>
          </button>
        </form>

        <p class="mt-6 text-center text-[12px] text-ink-subtle leading-relaxed">
          内容直接同步自你的 Memos，访问令牌仅保存在当前浏览器
        </p>
      </div>
    </main>
  </div>
</template>
