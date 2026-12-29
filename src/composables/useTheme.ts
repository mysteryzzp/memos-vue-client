import { ref } from 'vue';

const THEME_KEY = 'zhijian_memos_theme';

export type ThemeMode = 'light' | 'dark';

const theme = ref<ThemeMode>('light');
let initialized = false;

function applyTheme(mode: ThemeMode): void {
  theme.value = mode;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function initTheme(): void {
  if (initialized) return;
  initialized = true;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    saved = null;
  }
  if (saved === 'dark' || saved === 'light') {
    applyTheme(saved);
    return;
  }
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  applyTheme(prefersDark ? 'dark' : 'light');
}

export function useTheme() {
  initTheme();
  const toggleTheme = () => {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark');
  };
  return {
    theme,
    toggleTheme,
    setTheme: applyTheme,
  };
}
