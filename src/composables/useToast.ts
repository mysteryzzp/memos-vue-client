import { ref } from 'vue';
import type { ToastMessage } from '@/src/types/memos';

const toasts = ref<ToastMessage[]>([]);
let nextId = 1;

export function pushToast(text: string, type: ToastMessage['type'] = 'info', duration = 3200): void {
  const id = nextId++;
  toasts.value = [...toasts.value, { id, text, type }];
  window.setTimeout(() => {
    dismissToast(id);
  }, duration);
}

export function dismissToast(id: number): void {
  toasts.value = toasts.value.filter((item) => item.id !== id);
}

export function useToast() {
  return {
    toasts,
    pushToast,
    dismissToast,
  };
}
