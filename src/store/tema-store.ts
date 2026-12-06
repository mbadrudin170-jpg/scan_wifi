// src/store/tema-store.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'auto';

const STORAGE_KEY = 'openspot_theme_mode_v1';

interface TemaState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  loadMode: () => Promise<void>;
}

export const useTemaStore = create<TemaState>((set, get) => ({
  mode: 'auto',
  setMode: (nextMode) => {
    set({ mode: nextMode });
    AsyncStorage.setItem(STORAGE_KEY, nextMode).catch((error) => {
      console.error('Gagal menyimpan tema:', error);
    });
    console.log({ nextMode });
  },
  loadMode: async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark' || stored === 'auto') {
        set({ mode: stored });
      }
      console.log({ stored });
    } catch (error) {
      console.error('Gagal memuat tema:', error);
    }
  },
}));
