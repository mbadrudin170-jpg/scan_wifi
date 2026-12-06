// src/db/sandi-repo.ts
import {
  deleteAll,
  deleteWhere,
  insertColumns,
  SANDI_TABLE,
  SandiColumn,
  selectColumns,
} from './schema';
import { getDatabase } from './sqlite';

import type { SandiWifiModel } from '@/store/sandi-store';
import { StatusSandi } from '@/store/sandi-store';

const SANDI_COLUMNS = [
  SandiColumn.ID,
  SandiColumn.ID_SSID,
  SandiColumn.SANDI,
  SandiColumn.STATUS,
] as const;

function rowToSandiModel(row: unknown): SandiWifiModel | null {
  if (
    row !== null &&
    typeof row === 'object' &&
    SandiColumn.ID in row &&
    typeof (row as Record<string, unknown>)[SandiColumn.ID] === 'string' &&
    SandiColumn.ID_SSID in row &&
    ((row as Record<string, unknown>)[SandiColumn.ID_SSID] === null ||
      typeof (row as Record<string, unknown>)[SandiColumn.ID_SSID] === 'string') &&
    SandiColumn.SANDI in row &&
    typeof (row as Record<string, unknown>)[SandiColumn.SANDI] === 'string' &&
    SandiColumn.STATUS in row &&
    Object.values(StatusSandi).includes(
      (row as Record<string, unknown>)[SandiColumn.STATUS] as StatusSandi
    )
  ) {
    return {
      id: (row as Record<string, unknown>)[SandiColumn.ID] as string,
      idSsid: (row as Record<string, unknown>)[SandiColumn.ID_SSID] as string | null,
      sandi: (row as Record<string, unknown>)[SandiColumn.SANDI] as string,
      status: (row as Record<string, unknown>)[SandiColumn.STATUS] as StatusSandi,
    };
  }
  return null;
}

export function ambilSemuaSandi(): SandiWifiModel[] {
  const db = getDatabase();
  try {
    const sql = selectColumns(SANDI_TABLE, SANDI_COLUMNS) + ' ORDER BY id';
    const rows: unknown = db.getAllSync(sql);
    if (!Array.isArray(rows)) return [];
    return rows.map(rowToSandiModel).filter((w): w is SandiWifiModel => w !== null);
  } catch (error) {
    console.error('[sandi-repo] Gagal ambilSemuaSandi:', error);
    return [];
  }
}

export function tambahSandi(sandi: SandiWifiModel): void {
  const db = getDatabase();
  try {
    const sql = insertColumns(SANDI_TABLE, SANDI_COLUMNS);
    db.runSync(sql, [sandi.id, sandi.idSsid, sandi.sandi, sandi.status]);
  } catch (error) {
    console.error('[sandi-repo] Gagal tambahSandi:', error);
  }
}

export function hapusSatuSandi(id: string): void {
  const db = getDatabase();
  try {
    db.runSync(deleteWhere(SANDI_TABLE, SandiColumn.ID), [id]);
  } catch (error) {
    console.error('[sandi-repo] Gagal hapusSatuSandi:', error);
  }
}

export function hapusSemuaSandi(): void {
  const db = getDatabase();
  try {
    db.runSync(deleteAll(SANDI_TABLE));
  } catch (error) {
    console.error('[sandi-repo] Gagal hapusSemuaSandi:', error);
  }
}
