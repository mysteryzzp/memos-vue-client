import { ref } from 'vue';

const THEME_KEY = 'zhijian_memos_theme';

export type ThemeMode = 'light' | 'dark';

const theme = ref<ThemeMode>('light');
let initialized = false;

function applyTheme(mode: ThemeMode): void {
  theme.value = mode;
  document.documentElement.classList.toggle('dark', mode === 'dark');

  const themeColor = mode === 'dark' ? '#141413' : '#F7F6F2';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', themeColor);
  }
  const metaStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (metaStatus) {
    metaStatus.setAttribute('content', mode === 'dark' ? 'black-translucent' : 'default');
  }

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
