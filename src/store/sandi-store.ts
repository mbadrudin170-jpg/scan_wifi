import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';
import { create } from 'zustand';

interface SandiState {
  ssid: string;
  sandiHasil: string[];
  daftarSandi: string[];
  daftarSandiHasil: string[];

  // Actions
  setSsid: (ssid: string) => void;
  setDaftarSandi: (daftar: string[]) => void;
  generateSandi: () => void;
  generateDaftarSandi: () => void;
  reset: () => void;
  load: () => void;
}

export const useSandiStore = create<SandiState>((set, get) => ({
  ssid: '',
  sandiAsli: '',
  sandiHasil: [],
  daftarSandi: [],
  daftarSandiHasil: [],

  setSsid: (ssid) => set({ ssid }),
  setDaftarSandi: (daftarSandi) => set({ daftarSandi }),
  load() {},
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
