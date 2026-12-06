// src/store/tema-store.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'auto';

type ResolvedScheme = 'light' | 'dark';

const STORAGE_KEY = 'openspot_theme_mode_v1';

interface TemaState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  resolvedScheme: ResolvedScheme;
  loadMode: () => Promise<void>;
}

function getAutoSchemeByTime(date: Date = new Date()): ResolvedScheme {
  const hour = date.getHours();
  return hour >= 7 && hour < 19 ? 'light' : 'dark';
}

export const useTemaStore = create<TemaState>((set, get) => ({
  mode: 'auto',
  setMode: (nextMode) => {
    set({ mode: nextMode });
    AsyncStorage.setItem(STORAGE_KEY, nextMode).catch((error) => {
      console.error('Gagal menyimpan tema:', error);
    });
  },
  resolvedScheme: getAutoSchemeByTime(),
  loadMode: async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark' || stored === 'auto') {
        set({ mode: stored });
      }
    } catch (error) {
      console.error('Gagal memuat tema:', error);
    }
  },
}));
