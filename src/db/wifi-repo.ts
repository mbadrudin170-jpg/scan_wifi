// src/db/wifi-repo.ts
import { WIFI_TABLE, WifiColumn, selectColumns, insertColumns, deleteWhere, deleteAll } from './schema';
import { getDatabase } from './sqlite';

import type { WifiModel } from '@/store/wifi-store';

const WIFI_COLUMNS = [
  WifiColumn.ID,
  WifiColumn.SSID,
  WifiColumn.BSSID,
  WifiColumn.SANDI,
] as const;

function rowToWifiModel(row: unknown): WifiModel | null {
  if (
    row !== null &&
    typeof row === 'object' &&
    WifiColumn.ID in row && typeof (row as Record<string, unknown>)[WifiColumn.ID] === 'string' &&
    WifiColumn.SSID in row && typeof (row as Record<string, unknown>)[WifiColumn.SSID] === 'string' &&
    WifiColumn.BSSID in row && typeof (row as Record<string, unknown>)[WifiColumn.BSSID] === 'string' &&
    WifiColumn.SANDI in row && ((row as Record<string, unknown>)[WifiColumn.SANDI] === null || typeof (row as Record<string, unknown>)[WifiColumn.SANDI] === 'string')
  ) {
    return {
      id: (row as Record<string, unknown>)[WifiColumn.ID] as string,
      ssid: (row as Record<string, unknown>)[WifiColumn.SSID] as string,
      bssid: (row as Record<string, unknown>)[WifiColumn.BSSID] as string,
      sandi: (row as Record<string, unknown>)[WifiColumn.SANDI] as string | null,
    };
  }
  return null;
}

export function ambilWifiTersimpan(): WifiModel[] {
  const db = getDatabase();
  try {
    const sql = selectColumns(WIFI_TABLE, WIFI_COLUMNS) + ' ORDER BY ssid';
    const rows: unknown = db.getAllSync(sql);
    if (!Array.isArray(rows)) return [];
    return rows.map(rowToWifiModel).filter((w): w is WifiModel => w !== null);
  } catch (error) {
    console.error('[wifi-repo] Gagal ambilWifiTersimpan:', error);
    return [];
  }
}

export function tambahWifiTerdaftar(wifi: WifiModel): void {
  const db = getDatabase();
  try {
    const sql = insertColumns(WIFI_TABLE, WIFI_COLUMNS);
    db.runSync(sql, [wifi.id, wifi.ssid, wifi.bssid, wifi.sandi]);
  } catch (error) {
    console.error('[wifi-repo] Gagal tambahWifiTerdaftar:', error);
  }
}

export function hapusSatuWifi(id: string): void {
  const db = getDatabase();
  try {
    db.runSync(deleteWhere(WIFI_TABLE, WifiColumn.ID), [id]);
  } catch (error) {
    console.error('[wifi-repo] Gagal hapusSatuWifi:', error);
  }
}

export function hapusSemuaWifi(): void {
  const db = getDatabase();
  try {
    db.runSync(deleteAll(WIFI_TABLE));
  } catch (error) {
    console.error('[wifi-repo] Gagal hapusSemuaWifi:', error);
  }
}