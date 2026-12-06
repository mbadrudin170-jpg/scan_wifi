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

import { SandiWifiModel, StatusSandi, TipeSandi } from '@/store/sandi-store';

const SANDI_COLUMNS = [
  SandiColumn.ID,
  SandiColumn.ID_SSID,
  SandiColumn.SANDI,
  SandiColumn.STATUS,
  SandiColumn.TIPE,
] as const;

function isValidSandiRow(row: unknown): row is Record<string, unknown> {
  return (
    row !== null &&
    typeof row === 'object' &&
    SandiColumn.ID in row &&
    SandiColumn.ID_SSID in row &&
    SandiColumn.SANDI in row &&
    SandiColumn.STATUS in row
  );
}

function isValidStatus(value: unknown): value is StatusSandi {
  return value === StatusSandi.Sukses || value === StatusSandi.Gagal;
}
function isValidTipe(value: unknown): value is TipeSandi {
  return value === TipeSandi.Global || value === TipeSandi.Ssid;
}

function buatSandiDariBaris(row: unknown): SandiWifiModel | null {
  if (!isValidSandiRow(row)) {
    return null;
  }

  const id = row[SandiColumn.ID];
  const idSsid = row[SandiColumn.ID_SSID];
  const sandi = row[SandiColumn.SANDI];
  const status = row[SandiColumn.STATUS];
  const tipe = row[SandiColumn.TIPE];
  if (
    typeof id !== 'string' ||
    (idSsid !== null && typeof idSsid !== 'string') ||
    typeof sandi !== 'string' ||
    !isValidStatus(status) ||
    !isValidTipe(tipe)
  ) {
    return null;
  }

  return {
    id,
    idSsid,
    sandi,
    status,
    tipe,
  };
}

export function ambilSemuaSandi(): SandiWifiModel[] {
  const db = getDatabase();
  try {
    const sql = selectColumns(SANDI_TABLE, SANDI_COLUMNS) + ' ORDER BY id';
    const rows: unknown = db.getAllSync(sql);
    if (!Array.isArray(rows)) return [];
    return rows.map(buatSandiDariBaris).filter((w): w is SandiWifiModel => w !== null);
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
