// src/store/wifi-store.ts
import { getAllWifiNetworks } from '@/db/wifi-repo';
import { create } from 'zustand';

export interface WifiModel {
  id: string;
  ssid: string;
  bssid: string;
}

interface WifiState {
  load: boolean;
  daftarWifi: WifiModel[];
  setDaftarWifi: (daftar: WifiModel[]) => void;
  loadFromDatabase: () => void;
}

export const useWifiStore = create<WifiState>((set) => ({
  load: false,
  daftarWifi: [],

  setDaftarWifi: (daftar) => set({ daftarWifi: daftar }),

  loadFromDatabase: () => {
    const networks = getAllWifiNetworks();
    set({ daftarWifi: networks });
  },
}));
