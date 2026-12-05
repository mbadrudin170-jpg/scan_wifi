// src/store/wifi-store.ts
import { ambilWifiTersimpan, hapusSatuWifi, tambahWifiTerdaftar } from '@/db/wifi-repo';
import { create } from 'zustand';

export interface WifiModel {
  id: string;
  ssid: string;
  bssid: string;
  sandi: string | null;
}

interface WifiState {
  load: boolean;
  daftarWifi: WifiModel[];
  loadWifi: () => void;
  tambahWifi: (wifi: WifiModel) => void;
  hapusSatuWifi: (id: string) => void;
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

  hapusSatuWifi: (id: string) => {
    const existing = get().daftarWifi;
    const updated = existing.filter((w) => w.id !== id);
    hapusSatuWifi(id); // hapus dari DB
    set({ daftarWifi: updated }); // update store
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
