// src/db/sqlite.ts
import * as SQLite from 'expo-sqlite';

import { createTables } from './create-tabel';

let _db: SQLite.SQLiteDatabase | null = null;

/**
 * Dapatkan instance database (singleton).
 * Inisialisasi tabel saat pertama kali dipanggil.
 */
export function getDatabase(): SQLite.SQLiteDatabase {
  if (!_db) {
    _db = SQLite.openDatabaseSync('app.db');
    initializeDatabase(_db);
  }
  return _db;
}

function initializeDatabase(db: SQLite.SQLiteDatabase): void {
  try {
    createTables();
  } catch (error) {
    console.error('[sqlite] Gagal inisialisasi database:', error);
    throw error;
  }
}

/**
 * Tutup koneksi database (cleanup).
 */
export function closeDatabase(): void {
  if (_db) {
    try {
      _db.closeSync();
      _db = null;
    } catch (error) {
      console.error('[sqlite] Gagal close database:', error);
    }
  }
}
