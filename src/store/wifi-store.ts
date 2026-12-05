// src/store/wifi-store.ts
import { ambilWifiTersimpan, tambahWifiTerdaftar } from '@/db/wifi-repo';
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
  tambahWifi: (wifi: WifiModel) => void;
}

export const useWifiStore = create<WifiState>((set, get) => ({
  load: false,
  daftarWifi: [],

  tambahWifi(wifi) {
    const daftar = get().daftarWifi;
    
    tambahWifiTerdaftar(wifi);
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
