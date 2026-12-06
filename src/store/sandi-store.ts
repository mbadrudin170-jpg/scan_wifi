import { create } from 'zustand';

import { tambahSandi } from '@/db/sandi-repo';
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
  tambahSandi: (sandi: SandiWifiModel) => void;
  generateSandi: () => void;
  generateDaftarSandi: () => void;
}

export const useSandiStore = create<SandiState>((set, get) => ({
  ssid: '',
  sandiHasil: [],
  daftarSandi: [],
  daftarSandiHasil: [],
  daftarWifi: [],
  daftarSandiPerSsid: [],

  tambahSandi(sandi) {
    const daftarSandi = get().daftarSandi;
    tambahSandi(sandi);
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

  loadSandiStore: async () => {},
}));
