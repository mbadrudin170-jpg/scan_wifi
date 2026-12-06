import { create } from 'zustand';

import { tambahSandi } from '@/db/sandi-repo';
import { buatSandiDariSsid, prosesDaftarSandi } from '@/lib/pembuat-sandi';

export enum StatusSandi {
  Sukses = 'sukses',
  Gagal = 'gagal',
}
export enum TipeSandi {
  Global = 'global',
  Ssid = 'ssid',
}
export interface SandiWifiModel {
  id: string;
  idSsid: string | null;
  sandi: string;
  status: StatusSandi;
  tipe: TipeSandi;
}
interface SandiState {
  ssid: string;
  sandiHasil: string[];
  daftarSandiHasil: string[];
  daftarSandi: SandiWifiModel[];

  // Actions
  loadSandiStore: () => Promise<void>;
  generateSandi: () => void;
  generateDaftarSandi: () => void;
  getSandiByTipe: (tipe: TipeSandi) => SandiWifiModel[] | null;
  getSandiByIdSsid: (idSsid: string) => SandiWifiModel[] | null;
  tambahSandi: (sandi: SandiWifiModel) => void;
  hapusSandiById: (id: string) => void;
}

export const useSandiStore = create<SandiState>((set, get) => ({
  ssid: '',
  sandiHasil: [],
  daftarSandi: [],
  daftarSandiHasil: [],
  daftarWifi: [],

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

  getSandiByTipe(tipe) {
    const hasil = get().daftarSandi.filter((sandi) => sandi.tipe === tipe);
    return hasil.length > 0 ? hasil : null;
  },

  getSandiByIdSsid(idSsid) {
    const hasil = get().daftarSandi.filter((sandi) => sandi.idSsid === idSsid);
    return hasil.length > 0 ? hasil : null;
  },

  hapusSandiById(id) {

    
  },
}));
