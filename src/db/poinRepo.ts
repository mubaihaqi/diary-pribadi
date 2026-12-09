import { z } from 'zod';
import {
  gabungPoinRecord,
  hitungJumlahKata,
  hitungPoinCatatan,
  terapkanBatasHarian,
} from '../utils/bakuLogika';
import { getTodayIsoDate } from '../utils/tanggal';
import { createCatatanId } from './catatanRepo';
import { db, type CatatanRecord, type PoinRecord } from './database';

export const PoinSchema = z.object({
  id: z.string().trim().min(1),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jenis: z.enum(['dapat', 'makan']),
  sumber: z.enum(['catatan', 'quran', 'quran-streak', 'makan']),
  refId: z.string(),
  poin: z.number().int().nonnegative(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export function idPoinCatatan(catatanId: string): string {
  return `dapat:catatan:${catatanId}`;
}

export function createIdPoinMakan(): string {
  const uuid =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `makan:${uuid}`;
}

async function enqueuePoinOutbox(record: PoinRecord): Promise<void> {
  const existing = await db.outbox.where('entitasId').equals(record.id).toArray();
  const staleIds = existing
    .filter((item) => item.entitas === 'poin')
    .map((item) => item.id);
  if (staleIds.length > 0) {
    await db.outbox.bulkDelete(staleIds);
  }

  await db.outbox.put({
    id: createCatatanId(),
    entitas: 'poin',
    entitasId: record.id,
    aksi: 'upsert',
    payloadJson: JSON.stringify(record),
    percobaan: 0,
    berikutnyaPada: Date.now(),
    createdAt: new Date().toISOString(),
  });
}

export async function listSemuaPoin(): Promise<PoinRecord[]> {
  return db.poin.toArray();
}

/**
 * Memberi atau menaikkan poin catatan saat aksi Simpan (bukan autosave).
 * Diikat deterministik ke `dapat:catatan:<catatanId>`, menghormati batas 15 poin/hari,
 * tidak pernah menurunkan atau menggandakan poin.
 */
export async function beriPoinCatatanJikaLayak(
  catatan: CatatanRecord,
): Promise<PoinRecord | null> {
  if (catatan.statusCatatan !== 'aktif' || catatan.isDeleted) {
    return null;
  }

  const kata = hitungJumlahKata(catatan.teksPolos);
  const poinTarget = hitungPoinCatatan(kata);
  const poinId = idPoinCatatan(catatan.id);

  return db.transaction('rw', db.poin, db.outbox, async () => {
    const existing = await db.poin.get(poinId);
    const poinSekarang = existing?.poin ?? 0;

    if (poinTarget <= poinSekarang) {
      return existing ?? null;
    }

    const tanggalPoin = existing?.tanggal ?? getTodayIsoDate();
    const rowsPadaTanggal = await db.poin.where('tanggal').equals(tanggalPoin).toArray();
    const totalTerpakai = rowsPadaTanggal
      .filter((row) => row.jenis === 'dapat' && row.sumber === 'catatan')
      .reduce((acc, row) => acc + Math.max(0, Math.floor(row.poin)), 0);

    const tambahanDiizinkan = terapkanBatasHarian(poinTarget - poinSekarang, totalTerpakai);
    if (tambahanDiizinkan <= 0) {
      return existing ?? null;
    }

    const nowIso = new Date().toISOString();
    const record: PoinRecord = PoinSchema.parse({
      id: poinId,
      tanggal: tanggalPoin,
      jenis: 'dapat',
      sumber: 'catatan',
      refId: catatan.id,
      poin: poinSekarang + tambahanDiizinkan,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    });

    await db.poin.put(record);
    await enqueuePoinOutbox(record);
    return record;
  });
}

/**
 * Mencatat satu baris `makan` untuk seluruh persediaan dan antrean `outbox` dalam satu transaksi.
 */
export async function buatPoinMakanTransaksi(
  jumlahPoin: number,
  tanggalLokal: string = getTodayIsoDate(),
): Promise<PoinRecord> {
  if (!Number.isFinite(jumlahPoin) || jumlahPoin <= 0) {
    throw new Error('Jumlah cookies untuk dimakan harus lebih dari 0.');
  }
  const nowIso = new Date().toISOString();
  const record: PoinRecord = PoinSchema.parse({
    id: createIdPoinMakan(),
    tanggal: tanggalLokal,
    jenis: 'makan',
    sumber: 'makan',
    refId: '',
    poin: Math.floor(jumlahPoin),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await db.transaction('rw', db.poin, db.outbox, async () => {
    await db.poin.put(record);
    await enqueuePoinOutbox(record);
  });

  return record;
}

/**
 * Membatalkan baris `makan` HANYA jika masih berada di outbox lokal (belum pernah menyentuh Sheets).
 */
export async function batalkanPoinMakanBelumTerkirim(poinId: string): Promise<boolean> {
  return db.transaction('rw', db.poin, db.outbox, async () => {
    const pending = await db.outbox.where('entitasId').equals(poinId).toArray();
    const matchingOutbox = pending.filter((item) => item.entitas === 'poin');
    if (matchingOutbox.length === 0) {
      return false;
    }
    await db.outbox.bulkDelete(matchingOutbox.map((item) => item.id));
    await db.poin.delete(poinId);
    return true;
  });
}

export interface ImportPoinBatchResult {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
}

/**
 * Menggabungkan baris `poin` dari berkas cadangan v2 tanpa memberi poin baru dari catatan.
 */
export async function mergeImportedPoinWithOutbox(
  importedRows: ReadonlyArray<PoinRecord>,
): Promise<ImportPoinBatchResult> {
  if (importedRows.length === 0) {
    return { addedCount: 0, updatedCount: 0, skippedCount: 0 };
  }

  return db.transaction('rw', db.poin, db.outbox, async () => {
    const existingRows = await db.poin.toArray();
    const existingMap = new Map(existingRows.map((row) => [row.id, row]));

    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const incoming of importedRows) {
      const validated = PoinSchema.parse(incoming);
      const local = existingMap.get(validated.id);
      if (!local) {
        await db.poin.put(validated);
        await enqueuePoinOutbox(validated);
        existingMap.set(validated.id, validated);
        addedCount += 1;
        continue;
      }

      const merged = gabungPoinRecord(local, validated);
      if (merged.poin !== local.poin || merged.updatedAt !== local.updatedAt) {
        await db.poin.put(merged);
        await enqueuePoinOutbox(merged);
        existingMap.set(merged.id, merged);
        updatedCount += 1;
      } else {
        skippedCount += 1;
      }
    }

    return { addedCount, updatedCount, skippedCount };
  });
}
