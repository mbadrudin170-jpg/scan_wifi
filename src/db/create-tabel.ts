// src/db/create-tabel.ts
import { getDatabase } from './sqlite';

const TABLE_SCHEMAS: Record<string, string> = {
  wifi_networks: `
    CREATE TABLE IF NOT EXISTS wifi_networks (
      id TEXT PRIMARY KEY,
      ssid TEXT NOT NULL,
      bssid TEXT NOT NULL,
      sandi TEXT
    );
  `,
};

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

export function dropAllTables(): void {
  const db = getDatabase();

  const tables = Object.keys(TABLE_SCHEMAS).reverse();
  for (const tableName of tables) {
    try {
      db.execSync(`DROP TABLE IF EXISTS ${tableName};`);
      console.log(`[db] Tabel '${tableName}' dihapus`);
    } catch (error) {
      console.error(`[db] Gagal drop table '${tableName}':`, error);
    }
  }
}

export function tableExists(tableName: string): boolean {
  const db = getDatabase();
  try {
    const row = db.getFirstSync<{ count: number }>(
      `SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name=?`,
      [tableName]
    );
    return (row?.count ?? 0) > 0;
  } catch {
    return false;
  }
}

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
