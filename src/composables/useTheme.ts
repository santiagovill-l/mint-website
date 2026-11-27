import { ref } from 'vue';

export type ThemeMode = 'dark';

const theme = ref<ThemeMode>('dark');

export function useTheme() {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.add('dark');
    root.dataset.theme = 'dark';
    root.dataset.resolvedScheme = 'dark';
  }

  return {
    theme,
  };
}
