import { useSyncExternalStore } from 'react';

// index.html applies the stored theme before React loads, so there is no flash.
// This module keeps every toggle in sync with the class on <html>.
const KEY = 'advo360_theme';
const listeners = new Set();

const current = () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

function setTheme(next) {
  document.documentElement.classList.toggle('dark', next === 'dark');
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage blocked: theme lasts for this page only */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current);
  return { theme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}
