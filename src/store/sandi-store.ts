import { create } from 'zustand';

import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';
import { WifiNetwork } from '@/lib/wifi-scanner';

interface SandiState {
  ssid: string;
  sandiHasil: string[];
  daftarSandi: string[];
  daftarSandiHasil: string[];
  daftarWifi: WifiNetwork[];
  daftarSandiGlobal: string[];

  // Actions
  setSsid: (ssid: string) => void;
  setDaftarSandi: (daftar: string[]) => void;
  setDaftarSandiGlobal: (dg: string[]) => void;
  setDaftarWifi: (daftar: WifiNetwork[]) => void;
  generateSandi: () => void;
  generateDaftarSandi: () => void;
  reset: () => void;
}

export const useSandiStore = create<SandiState>((set, get) => ({
  ssid: '',
  sandiAsli: '',
  sandiHasil: [],
  daftarSandi: [],
  daftarSandiHasil: [],
  daftarWifi: [],
  daftarSandiGlobal: [],
  setDaftarSandiGlobal(dg) {},
  setSsid: (ssid) => set({ ssid }),
  setDaftarSandi: (daftarSandi) => set({ daftarSandi }),
  setDaftarWifi(daftar) {
    set({ daftarWifi: daftar });
  },
  generateSandi: () => {
    const { ssid } = get();
    const hasil = buatSandiDariSsid(ssid);
    set({ sandiHasil: hasil });
  },

  generateDaftarSandi: () => {
    const { ssid } = get();
    const hasil = prosesDaftarSandi(ssid);
    set({ daftarSandiHasil: [...get().daftarSandiHasil, ...hasil] });
  },

  reset: () =>
    set({
      ssid: '',
      sandiHasil: [],
      daftarSandi: [],
      daftarSandiHasil: [],
    }),
}));
