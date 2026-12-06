// src/db/wifi-repo.ts
import {
  WIFI_TABLE,
  WifiColumn,
  deleteAll,
  deleteWhere,
  insertColumns,
  selectColumns,
} from './schema';
import { getDatabase } from './sqlite';

import type { WifiModel } from '@/store/wifi-store';

const WIFI_COLUMNS = [
  WifiColumn.ID,
  WifiColumn.SSID,
  WifiColumn.BSSID,
  WifiColumn.SANDI,
] as const;

function isValidWifiRow(row: unknown): row is Record<string, unknown> {
  return (
    row !== null &&
    typeof row === 'object' &&
    WifiColumn.ID in row &&
    WifiColumn.SSID in row &&
    WifiColumn.BSSID in row &&
    WifiColumn.SANDI in row
  );
}

function rowToWifiModel(row: unknown): WifiModel | null {
  if (!isValidWifiRow(row)) return null;

  // Tidak perlu as Record<string, unknown> — type guard sudah menyanjurin
  const id = row[WifiColumn.ID];
  const ssid = row[WifiColumn.SSID];
  const bssid = row[WifiColumn.BSSID];
  const sandi = row[WifiColumn.SANDI];

  if (typeof id !== 'string') return null;
  if (typeof ssid !== 'string') return null;
  if (typeof bssid !== 'string') return null;
  if (sandi !== null && typeof sandi !== 'string') return null;

  return {
    id,
    ssid,
    bssid,
    sandi,
  };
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
