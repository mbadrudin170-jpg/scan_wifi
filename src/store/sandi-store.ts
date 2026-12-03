import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';
import { create } from 'zustand';

interface SandiState {
  ssid: string;
  sandiAsli: string;
  sandiHasil: string;
  daftarSandi: string[];
  daftarSandiHasil: string[];

  // Actions
  setSsid: (ssid: string) => void;
  setSandiAsli: (sandi: string) => void;
  setDaftarSandi: (daftar: string[]) => void;
  generateSandi: () => void;
  generateDaftarSandi: () => void;
  reset: () => void;
}

export const useSandiStore = create<SandiState>((set, get) => ({
  ssid: '',
  sandiAsli: '',
  sandiHasil: '',
  daftarSandi: [],
  daftarSandiHasil: [],

  setSsid: (ssid) => set({ ssid }),
  setSandiAsli: (sandiAsli) => set({ sandiAsli }),
  setDaftarSandi: (daftarSandi) => set({ daftarSandi }),

  generateSandi: () => {
    const { ssid, sandiAsli } = get();
    const hasil = buatSandiDariSsid(ssid, sandiAsli);
    set({ sandiHasil: hasil });
  },

  generateDaftarSandi: () => {
    const { ssid, daftarSandi } = get();
    const hasil = prosesDaftarSandi(ssid, daftarSandi);
    set({ daftarSandiHasil: hasil });
  },

  reset: () =>
    set({
      ssid: '',
      sandiAsli: '',
      sandiHasil: '',
      daftarSandi: [],
      daftarSandiHasil: [],
    }),
}));
