// src/db/wifi-repo.ts
import type { WifiModel } from '@/store/wifi-store';
import { getDatabase } from './sqlite';

function rowSandiModel(row: unknown): SandiWifiModel | null {
  if (
    row !== null &&
    typeof row === 'object' &&
    'id' in row &&
    typeof (row as Record<string, unknown>).id === 'string' &&
    'idSsid' in row &&
    typeof (row as Record<string, unknown>).ssid === 'string' &&
    'sandi' in row &&
    ((row as Record<string, unknown>).sandi === null ||
      typeof (row as Record<string, unknown>).sandi === 'string')
  ) {
    return {
      id: (row as Record<string, unknown>).id as string,
      idSsid: (row as Record<string, unknown>).ssid as string,
      sandi: (row as Record<string, unknown>).sandi as string | null,
      sttaus,
    };
  }
  return null;
}
export function ambilSemuaSandi(): WifiModel[] {
  const db = getDatabase();
  try {
    const rows: unknown = db.getAllSync(
      'SELECT id, ssid, bssid, sandi FROM wifi_networks ORDER BY ssid'
    );
    if (!Array.isArray(rows)) return [];
    return rows.map(rowToWifiModel).filter((w): w is WifiModel => w !== null);
  } catch (error) {
    console.error('[wifi-repo] Gagal getAllWifiNetworks:', error);
    return [];
  }
}

export function tambahSandi(wifi: WifiModel): void {
  const db = getDatabase();
  try {
    db.runSync(`INSERT OR REPLACE INTO wifi_networks (id, ssid, bssid,sandi) VALUES (?, ?, ?, ?)`, [
      wifi.id,
      wifi.ssid,
      wifi.bssid,
      wifi.sandi,
    ]);
  } catch (error) {
    console.error('[wifi-repo] Gagal insertWifiNetwork:', error);
  }
}

export function hapusSatuSandi(id: string): void {
  const db = getDatabase();
  try {
    db.runSync('DELETE FROM wifi_networks WHERE id = ?', [id]);
  } catch (error) {
    console.error('[wifi-repo] Gagal hapusSatuWifi:', error);
  }
}
export function hapusSemuaSandi(): void {
  const db = getDatabase();
  try {
    db.runSync('DELETE FROM wifi_networks');
  } catch (error) {
    console.error('[wifi-repo] Gagal clearWifiNetworks:', error);
  }
}
