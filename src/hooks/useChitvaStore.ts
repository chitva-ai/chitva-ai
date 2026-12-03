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
export type ThemeMode = 'light' | 'dark';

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

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // storage unavailable — fall through to the OS preference
    }
    return typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
    }
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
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

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  return {
    store: storeRef.current,
    snapshot,
    canUndo,
    canRedo,
    theme,
    toggleTheme,
    loadPreset,
  };
}
