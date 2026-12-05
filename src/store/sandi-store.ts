import { create } from 'zustand';

import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';
import {
  getGlobalCandidatePasswords,
  hapusSatuSandiSsid,
  hapusSemuaSandiGlobal,
  simpanSandiGlobal,
} from '@/lib/storage/candidate';
import { WifiNetwork } from '@/lib/wifi-scanner';

export interface SandiState {
  ssid: string;
  sandiHasil: string[];
  daftarSandi: string[];
  daftarSandiHasil: string[];
  daftarWifi: WifiNetwork[];
  daftarSandiGlobal: string[];
  daftarSandiPerSsid: string[];

  // Actions
  loadSandiStore: () => Promise<void>;
  setSsid: (ssid: string) => void;
  setDaftarSandi: (daftar: string[]) => void;
  ambilSandiGlobal: () => Promise<void>;
  tambahSandiGlobal: (dg: string[]) => Promise<void>;
  setHapusSatuSandiGlobal: (pwd: string) => Promise<void>;
  hapusSatuSandiSsid: (ssid: string, password: string) => Promise<void>;
  setHapusSemuaSandiGlobal: () => Promise<void>;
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

  loadSandiStore: async () => {
    await get().ambilSandiGlobal();
    // load lain kalau perlu
  },
}));
