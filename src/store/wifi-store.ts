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
  loadFromDatabase: () => void;
}

export const useWifiStore = create<WifiState>((set) => ({
  load: false,
  daftarWifi: [],

  loadFromDatabase: () => {
    const networks = getAllWifiNetworks();
    set({ daftarWifi: networks });
  },
}));
