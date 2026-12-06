// src/db/schema.ts

// ===== Tabel: wifi_networks =====
export const WIFI_TABLE = 'wifi_networks';

export const WifiColumn = {
  ID: 'id',
  SSID: 'ssid',
  BSSID: 'bssid',
  SANDI: 'sandi',
  CAPABILITIES: 'capabilities',
  FREQUENCY: 'frequency',
  LEVEL: 'level',
  TIMESTAMP: 'timestamp',
} as const;

export type WifiColumn = (typeof WifiColumn)[keyof typeof WifiColumn];

// ===== Tabel: sandi_wifi =====
export const SANDI_TABLE = 'sandi_wifi';

export const SandiColumn = {
  ID: 'id',
  ID_SSID: 'id_ssid',
  SANDI: 'sandi',
  STATUS: 'status',
  TIPE: 'tipe',
} as const;

export type SandiColumn = (typeof SandiColumn)[keyof typeof SandiColumn];

// ===== Helper build query =====
export function selectColumns(table: string, columns: readonly string[]): string {
  return `SELECT ${columns.join(', ')} FROM ${table}`;
}

export function insertColumns(table: string, columns: readonly string[]): string {
  const cols = columns.join(', ');
  const placeholders = columns.map(() => '?').join(', ');
  return `INSERT OR REPLACE INTO ${table} (${cols}) VALUES (${placeholders})`;
}

export function deleteWhere(table: string, whereColumn: string): string {
  return `DELETE FROM ${table} WHERE ${whereColumn} = ?`;
}

export function deleteAll(table: string): string {
  return `DELETE FROM ${table}`;
}
