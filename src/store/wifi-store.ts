// src/store/wifi-store.ts
import { ambilWifiTersimpan } from '@/db/wifi-repo';
import { create } from 'zustand';

export interface WifiModel {
  id: string;
  ssid: string;
  bssid: string;
}

interface WifiState {
  load: boolean;
  daftarWifi: WifiModel[];
  loadWifi: () => void;
}

export const useWifiStore = create<WifiState>((set) => ({
  load: false,
  daftarWifi: [],

  loadWifi: () => {
    try {
      const networks = ambilWifiTersimpan();
      set({ daftarWifi: networks });
    } catch (e) {
      console.error({ e });
    }
  },
}));
