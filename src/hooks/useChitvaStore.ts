import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChitvaGraphStore,
  createArchitectureReviewSeed,
  createBlankSessionSeed,
  createProductStrategySeed,
  createWarmupSampleSeed,
  type CanvasSnapshot,
} from '../../packages/core';
import { CHITANION_ONBOARDING_KEY } from './useChitanion';

const STORAGE_KEY = 'chitva-ai-map-crdt-v1';
const THEME_KEY = 'chitva-ai-map-theme';

export type PresetKey = 'warmup' | 'architecture' | 'roadmap' | 'blank';
export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

function getSystemTheme(): ResolvedTheme {
  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function readStoredTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // storage unavailable — fall through to system default
  }
  return 'system';
}

function initializeStore(): ChitvaGraphStore {
  const store = new ChitvaGraphStore();
  try {
    const onboardingDone =
      window.localStorage.getItem(CHITANION_ONBOARDING_KEY) === 'done';
    if (!onboardingDone) {
      store.loadSnapshot(createWarmupSampleSeed());
      return store;
    }
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && store.applyStateBase64(saved)) {
      return store;
    }
  } catch {
    // Fallback cleanly to warm-up sample seed if localStorage is unavailable
  }
  store.loadSnapshot(createArchitectureReviewSeed());
  return store;
}

export function useChitvaStore() {
  const storeRef = useRef<ChitvaGraphStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = initializeStore();
  }

  const [snapshot, setSnapshot] = useState<CanvasSnapshot>(() =>
    storeRef.current!.getSnapshot()
  );
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const [theme, setThemeState] = useState<ThemeMode>(readStoredTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const syncSystem = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    syncSystem();
    mq.addEventListener('change', syncSystem);
    return () => mq.removeEventListener('change', syncSystem);
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== THEME_KEY) return;
      setThemeState(
        e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system'
      );
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      root.setAttribute('data-theme', 'dark');
      meta?.setAttribute('content', 'dark');
    } else if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
      root.setAttribute('data-theme', 'light');
      meta?.setAttribute('content', 'light');
    } else {
      root.classList.remove('dark', 'light');
      root.removeAttribute('data-theme');
      meta?.setAttribute('content', 'light dark');
    }
  }, [theme]);

  useEffect(() => {
    const store = storeRef.current!;
    let saveTimer: number | null = null;

    const unsubscribe = store.subscribe(() => {
      setSnapshot(store.getSnapshot());
      setCanUndo(store.canUndo());
      setCanRedo(store.canRedo());

      if (saveTimer !== null) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        try {
          window.localStorage.setItem(STORAGE_KEY, store.encodeStateBase64());
        } catch {
          // ignore quota errors
        }
      }, 150);
    });

    return () => {
      if (saveTimer !== null) window.clearTimeout(saveTimer);
      unsubscribe();
    };
  }, []);

  const loadPreset = useCallback((preset: PresetKey) => {
    const store = storeRef.current!;
    const seed =
      preset === 'warmup'
        ? createWarmupSampleSeed()
        : preset === 'architecture'
          ? createArchitectureReviewSeed()
          : preset === 'roadmap'
            ? createProductStrategySeed()
            : createBlankSessionSeed();
    store.loadSnapshot(seed);
    try {
      window.localStorage.setItem(STORAGE_KEY, store.encodeStateBase64());
    } catch {
      // ignore
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    try {
      if (next === 'system') {
        window.localStorage.removeItem(THEME_KEY);
      } else {
        window.localStorage.setItem(THEME_KEY, next);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const resolvedTheme: ResolvedTheme = theme === 'system' ? systemTheme : theme;

  return {
    store: storeRef.current,
    snapshot,
    canUndo,
    canRedo,
    theme,
    systemTheme,
    resolvedTheme,
    setTheme,
    loadPreset,
  };
}
