import { create } from 'zustand';

import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';

export enum StatusSandi {
  Sukses = 'sukses',
  Gagal = 'gagal',
}
export interface SandiWifiModel {
  id: string;
  idSsid: string | null;
  sandi: string;
  status: StatusSandi;
}
export interface SandiState {
  ssid: string;
  sandiHasil: string[];
  daftarSandi: string[];
  daftarSandiHasil: string[];
  daftarSandiPerSsid: SandiWifiModel[];

  // Actions
  loadSandiStore: () => Promise<void>;
  setDaftarSandi: (daftar: string[]) => void;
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
  daftarSandiPerSsid: [],

  setDaftarSandi: (daftarSandi) => set({ daftarSandi }),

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

  loadSandiStore: async () => {
    await get().ambilSandiGlobal();
  },
}));
