import { create } from 'zustand';

import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';
import {
  getGlobalCandidatePasswords,
  hapusSatuSandiSsid,
  hapusSemuaSandiGlobal,
  simpanSandiGlobal,
} from '@/lib/storage/candidate';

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
  daftarSandiGlobal: SandiWifiModel[];
  daftarSandiPerSsid: SandiWifiModel[];

  // Actions
  loadSandiStore: () => Promise<void>;
  setDaftarSandi: (daftar: string[]) => void;
  ambilSandiGlobal: () => Promise<void>;
  tambahSandiGlobal: (dg: string[]) => Promise<void>;
  setHapusSatuSandiGlobal: (pwd: string) => Promise<void>;
  hapusSatuSandiSsid: (ssid: string, password: string) => Promise<void>;
  setHapusSemuaSandiGlobal: () => Promise<void>;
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

  ambilSandiGlobal: async () => {
    const existing = await getGlobalCandidatePasswords();
    set({ daftarSandiGlobal: existing });
  },
  tambahSandiGlobal: async (dg) => {
    const existing = get().daftarSandiGlobal;
    const merged = Array.from(new Set([...existing, ...dg]));
    await simpanSandiGlobal(merged);
    set({ daftarSandiGlobal: merged });
  },
  setHapusSatuSandiGlobal: async (pwd) => {
    const existing = get().daftarSandiGlobal;
    const updated = existing.filter((p) => p !== pwd);
    await simpanSandiGlobal(updated);
    set({ daftarSandiGlobal: updated });
  },
  hapusSatuSandiSsid: async (ssid, password) => {
    await hapusSatuSandiSsid(ssid, password);
  },
  setHapusSemuaSandiGlobal: async () => {
    await hapusSemuaSandiGlobal();
    set({ daftarSandiGlobal: [] });
  },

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
    // load lain kalau perlu
  },
}));
