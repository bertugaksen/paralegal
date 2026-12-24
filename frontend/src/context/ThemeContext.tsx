import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'paralegal-theme';

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (next: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // localStorage erişilemiyorsa sistem ayarına düş
  }
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // matchMedia yoksa açık mod
  }
  return 'light';
}

export function applyThemeAttribute(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = mode;
}

function spawnScanlineOverlay(direction: 'down' | 'up', durationMs: number): void {
  if (typeof document === 'undefined') return;
  const existing = document.querySelectorAll('.theme-scanline');
  existing.forEach((el) => el.remove());

  const line = document.createElement('div');
  line.className = `theme-scanline theme-scanline-${direction}`;
  line.setAttribute('aria-hidden', 'true');
  document.body.appendChild(line);

  window.setTimeout(() => {
    line.remove();
  }, durationMs + 100);
}

const TRANSITION_DURATION_MS = 520;

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const initial = getInitialTheme();
    applyThemeAttribute(initial);
    return initial;
  });

  // Kullanıcı elle seçim yapmadıysa işletim sistemi tema değişimini takip et
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      try {
        const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === 'light' || saved === 'dark') return;
      } catch {
        // ignore
      }
      const next: ThemeMode = e.matches ? 'dark' : 'light';
      applyThemeAttribute(next);
      setThemeState(next);
    };
    mq.addEventListener('change', handleSystemChange);
    return () => mq.removeEventListener('change', handleSystemChange);
  }, []);

  const transitionToTheme = useCallback(
    (next: ThemeMode) => {
      if (next === theme) return;

      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      // Açık -> Koyu: yukarıdan aşağıya ('down')
      // Koyu -> Açık: aşağıdan yukarıya ('up')
      const direction: 'down' | 'up' = next === 'dark' ? 'down' : 'up';

      if (prefersReduced || typeof document === 'undefined') {
        applyThemeAttribute(next);
        setThemeState(next);
        return;
      }

      const docAny = document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      };

      document.documentElement.dataset.themeTransition = direction;
      spawnScanlineOverlay(direction, TRANSITION_DURATION_MS);

      if (typeof docAny.startViewTransition === 'function') {
        const transition = docAny.startViewTransition(() => {
          applyThemeAttribute(next);
          setThemeState(next);
        });
        transition.finished.finally(() => {
          delete document.documentElement.dataset.themeTransition;
        });
      } else {
        applyThemeAttribute(next);
        setThemeState(next);
        window.setTimeout(() => {
          delete document.documentElement.dataset.themeTransition;
        }, TRANSITION_DURATION_MS + 60);
      }
    },
    [theme]
  );

  const toggleTheme = useCallback(() => {
    transitionToTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, transitionToTheme]);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme: transitionToTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
