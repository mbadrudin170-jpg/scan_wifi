// src/store/wifi-store.ts
import { ambilWifiTersimpan, tambahWifiTerdaftar } from '@/db/wifi-repo';
import { create } from 'zustand';

export interface WifiModel {
  id: string;
  ssid: string;
  bssid: string;
  sandi: string;
}

interface WifiState {
  load: boolean;
  daftarWifi: WifiModel[];
  loadWifi: () => void;
  tambahWifi: (wifi: WifiModel) => void;
}

export const useWifiStore = create<WifiState>((set, get) => ({
  load: false,
  daftarWifi: [],

  tambahWifi(wifi) {
    try {
      const existing = get().daftarWifi;
      const updated = existing.filter((p) => p !== wifi);
      tambahWifiTerdaftar(wifi);
      set({ daftarWifi: updated });
    } catch (e) {
      console.error({ e });
    }
  },

  loadWifi: () => {
    if (get().load) return;
    try {
      const networks = ambilWifiTersimpan();
      set({ load: true, daftarWifi: networks });
    } catch (e) {
      console.error({ e });
    }
  },
}));
