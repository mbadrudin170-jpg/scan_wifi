import { create } from 'zustand';

export interface WifiModel {
  id: string;
  ssid: string;
  bssid: string;
}

interface WifiState {
  daftarWifi: WifiModel[];

  setDaftarWifi: (dg: WifiModel[]) => Promise<void>;
}
export const useWifiStore = create<WifiState>((set, get) => ({
    daftarWifi:[];
    setDaftar
}));
