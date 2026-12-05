import { create } from 'zustand';

import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';
import { getGlobalCandidatePasswords, saveGlobalCandidatePasswords } from '@/lib/storage';
import { WifiNetwork } from '@/lib/wifi-scanner';

interface SandiState {
  ssid: string;
  sandiHasil: string[];
  daftarSandi: string[];
  daftarSandiHasil: string[];
  daftarWifi: WifiNetwork[];
  daftarSandiGlobal: string[];

  // Actions
  loadSandiStore: () => Promise<void>;
  setSsid: (ssid: string) => void;
  setDaftarSandi: (daftar: string[]) => void;
  ambilSandiGlobal: () => void;
  tambahSandiGlobal: (dg: string[]) => Promise<void>;
  hapusSandiGlobal: () => void;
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

  ambilSandiGlobal: async () => {
    const existing = await getGlobalCandidatePasswords();
    set({ daftarSandiGlobal: existing });
  },
  tambahSandiGlobal: async (dg) => {
    const existing = await getGlobalCandidatePasswords();
    const merged = Array.from(new Set([...existing, ...dg]));
    await saveGlobalCandidatePasswords(merged);
    set({ daftarSandiGlobal: merged });
  },
  hapusSandiGlobal() {},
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
    const daftarSandiGlobal = await getGlobalCandidatePasswords();
    console.log({ daftarSandiGlobal });
    set({
      daftarSandiGlobal: daftarSandiGlobal,
    });
  },
}));
