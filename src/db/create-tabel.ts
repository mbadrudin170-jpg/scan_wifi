// src/db/create-tabel.ts
import { SANDI_TABLE, SandiColumn, WIFI_TABLE, WifiColumn } from './schema';
import { getDatabase } from './sqlite';

const TABLE_SCHEMAS: Record<string, string> = {
  [WIFI_TABLE]: `
    CREATE TABLE IF NOT EXISTS ${WIFI_TABLE} (
      ${WifiColumn.ID} TEXT PRIMARY KEY,
      ${WifiColumn.SSID} TEXT NOT NULL,
      ${WifiColumn.BSSID} TEXT NOT NULL,
      ${WifiColumn.SANDI} TEXT,
      ${WifiColumn.CAPABILITIES} TEXT,
      ${WifiColumn.FREQUENCY} INTEGER,
      ${WifiColumn.LEVEL} INTEGER,
      ${WifiColumn.TIMESTAMP} INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      UNIQUE(${WifiColumn.SSID}, ${WifiColumn.BSSID})
    );
  `,
  [SANDI_TABLE]: `
    CREATE TABLE IF NOT EXISTS ${SANDI_TABLE} (
      ${SandiColumn.ID} TEXT PRIMARY KEY,
      ${SandiColumn.ID_SSID} TEXT,
      ${SandiColumn.SANDI} TEXT NOT NULL,
      ${SandiColumn.STATUS} TEXT NOT NULL
    );
  `,
};

/**
 * Jalankan semua CREATE TABLE.
 * Dipanggil sekali saat inisialisasi database (lihat sqlite.ts).
 */
export function createTables(): void {
  const db = getDatabase();

  for (const [tableName, sql] of Object.entries(TABLE_SCHEMAS)) {
    try {
      db.execSync(sql);
      console.log(`[db] Tabel '${tableName}' siap`);
    } catch (error) {
      console.error(`[db] Gagal create table '${tableName}':`, error);
      throw error;
    }
  }
}

/**
 * Hapus semua tabel (untuk testing/reset).
 * Hati-hati: menghapus semua data!
 */
export function dropAllTables(): void {
  const db = getDatabase();

  const tables = Object.keys(TABLE_SCHEMAS).reverse(); // child dulu jika ada FK
  for (const tableName of tables) {
    try {
      db.execSync(`DROP TABLE IF EXISTS ${tableName};`);
      console.log(`[db] Tabel '${tableName}' dihapus`);
    } catch (error) {
      console.error(`[db] Gagal drop table '${tableName}':`, error);
    }
  }
}

/**
 * Cek apakah tabel sudah ada.
 */
export function tableExists(tableName: string): boolean {
  const db = getDatabase();
  try {
    const row = db.getFirstSync<{ count: number }>(
      "SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name=?",
      [tableName]
    );
    return (row?.count ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * Dapatkan info kolom tabel (PRAGMA table_info).
 */
export function getTableInfo(tableName: string): Array<{
  cid: number;
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
}> {
  const db = getDatabase();
  try {
    return db.getAllSync(`PRAGMA table_info(${tableName});`);
  } catch {
    return [];
  }
}
