import {
  db,
  type CatatanRecord,
  type FontCatatan,
  type KategoriCatatan,
  type MoodCatatan,
  type TeksturKertasCatatan,
  type TemaLatarCatatan,
  type WarnaCatatan,
} from './database';
import {
  CatatanSchema,
  FontCatatanSchema,
  KategoriSchema,
  StatusCatatanSchema,
} from './catatanSchemas';
import { extractPlainText, sanitizeCatatanHtml } from '../utils/catatanHelpers';
import { planBackupMerge } from '../utils/backupUtils';

export {
  CatatanSchema,
  FontCatatanSchema,
  KategoriSchema,
  StatusCatatanSchema,
};

export interface SaveCatatanInput {
  id: string;
  tanggal: string;
  kategori: KategoriCatatan;
  judul: string;
  kontenHtml: string;
  font: FontCatatan;
  mood?: MoodCatatan | null;
  warna?: WarnaCatatan | null;
  koleksiId?: string | null;
  temaLatar?: TemaLatarCatatan | null;
  teksturKertas?: TeksturKertasCatatan | null;
  lampiranIds?: string[];
  createdAt?: string;
}

function generateId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `cat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createCatatanId(): string {
  return generateId();
}

async function enqueueCatatanOutbox(record: CatatanRecord): Promise<void> {
  // Outbox idempotent per entitasId agar antrean tetap ringkas untuk Tahap 3
  const existing = await db.outbox.where('entitasId').equals(record.id).toArray();
  const idsToReplace = existing
    .filter((item) => item.entitas === 'catatan')
    .map((item) => item.id);

  if (idsToReplace.length > 0) {
    await db.outbox.bulkDelete(idsToReplace);
  }

  await db.outbox.put({
    id: generateId(),
    entitas: 'catatan',
    entitasId: record.id,
    aksi:
      record.statusCatatan === 'aktif' || record.statusCatatan === 'diarsipkan'
        ? 'upsert'
        : 'delete',
    payloadJson: JSON.stringify(record),
    percobaan: 0,
    berikutnyaPada: Date.now(),
    createdAt: new Date().toISOString(),
  });
}

export async function listActiveCatatan(): Promise<CatatanRecord[]> {
  const all = await db.catatan.toArray();
  return all
    .filter(
      (item) =>
        !item.isDeleted &&
        item.statusCatatan !== 'dibuang' &&
        item.statusCatatan !== 'diarsipkan',
    )
    .sort((a, b) => {
      if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export async function listArchivedCatatan(): Promise<CatatanRecord[]> {
  const all = await db.catatan.toArray();
  return all
    .filter((item) => !item.isDeleted && item.statusCatatan === 'diarsipkan')
    .sort((a, b) => {
      if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export async function listDeletedCatatan(): Promise<CatatanRecord[]> {
  const all = await db.catatan.toArray();
  return all
    .filter((item) => item.isDeleted && item.statusCatatan !== 'dibuang')
    .sort((a, b) => (b.deletedAt ?? b.updatedAt).localeCompare(a.deletedAt ?? a.updatedAt));
}

/** Catatan yang sudah dibuang permanen (isi dikosongkan) — tidak ditampilkan di mana pun. */
export async function listDiscardedCatatan(): Promise<CatatanRecord[]> {
  const all = await db.catatan.toArray();
  return all.filter((item) => item.statusCatatan === 'dibuang');
}

export async function getCatatanById(id: string): Promise<CatatanRecord | undefined> {
  return db.catatan.get(id);
}

export async function saveCatatan(input: SaveCatatanInput): Promise<CatatanRecord> {
  const existing = await db.catatan.get(input.id);
  const nowIso = new Date().toISOString();
  const cleanHtml = sanitizeCatatanHtml(input.kontenHtml);
  const plainText = extractPlainText(cleanHtml);

  const candidate: CatatanRecord = {
    id: input.id,
    tanggal: input.tanggal,
    kategori: input.kategori,
    judul: input.judul.trim(),
    kontenHtml: cleanHtml,
    teksPolos: plainText,
    font: input.font,
    mood: input.mood !== undefined ? input.mood : existing?.mood ?? null,
    warna: input.warna !== undefined ? input.warna : existing?.warna ?? null,
    koleksiId: input.koleksiId !== undefined ? input.koleksiId : existing?.koleksiId,
    temaLatar: input.temaLatar !== undefined ? input.temaLatar : existing?.temaLatar ?? null,
    teksturKertas:
      input.teksturKertas !== undefined ? input.teksturKertas : existing?.teksturKertas ?? null,
    lampiranIds: input.lampiranIds ?? existing?.lampiranIds ?? [],
    createdAt: existing?.createdAt ?? input.createdAt ?? nowIso,
    updatedAt: nowIso,
    isDeleted: false,
    deletedAt: null,
    statusCatatan: existing?.statusCatatan === 'diarsipkan' ? 'diarsipkan' : 'aktif',
  };

  const validated = CatatanSchema.parse(candidate);

  await db.transaction('rw', db.catatan, db.outbox, async () => {
    await db.catatan.put(validated);
    await enqueueCatatanOutbox(validated);
  });

  return validated;
}

/**
 * Memperbarui hanya daftar `lampiranIds` catatan yang sudah tersimpan tanpa
 * menyentuh/menimpa judul, tanggal, mood, atau isi catatan yang mungkin sedang disunting.
 */
export async function updateCatatanLampiranOnly(
  id: string,
  lampiranIds: string[]
): Promise<CatatanRecord | null> {
  return db.transaction('rw', db.catatan, db.outbox, async () => {
    const existing = await db.catatan.get(id);
    if (!existing) return null;

    const updated: CatatanRecord = CatatanSchema.parse({
      ...existing,
      lampiranIds,
      updatedAt: new Date().toISOString(),
    });
    await db.catatan.put(updated);
    await enqueueCatatanOutbox(updated);
    return updated;
  });
}

export async function moveCatatanToTrash(id: string): Promise<CatatanRecord | null> {
  const existing = await db.catatan.get(id);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const updated: CatatanRecord = CatatanSchema.parse({
    ...existing,
    isDeleted: true,
    deletedAt: nowIso,
    updatedAt: nowIso,
    statusCatatan: 'dihapus',
  });

  await db.transaction('rw', db.catatan, db.outbox, async () => {
    await db.catatan.put(updated);
    await enqueueCatatanOutbox(updated);
  });

  return updated;
}

export async function restoreCatatanFromTrash(id: string): Promise<CatatanRecord | null> {
  const existing = await db.catatan.get(id);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const updated: CatatanRecord = CatatanSchema.parse({
    ...existing,
    isDeleted: false,
    deletedAt: null,
    updatedAt: nowIso,
    statusCatatan: 'aktif',
  });

  await db.transaction('rw', db.catatan, db.outbox, async () => {
    await db.catatan.put(updated);
    await enqueueCatatanOutbox(updated);
  });

  return updated;
}

/**
 * Hapus permanen (soft delete) sebuah catatan yang sudah ada di Sampah.
 *
 * Aturan (ATURAN-AI #11): baris di Google Sheets TIDAK dihapus keras. Status catatan
 * diubah menjadi `dibuang`, isi HTML dikosongkan, `deletedAt` dikosongkan, dan lampiran
 * terkait ditandai terhapus (soft delete di IndexedDB + penanda status di Sheets/Drive).
 */
export async function purgeCatatan(id: string): Promise<CatatanRecord | null> {
  const existing = await db.catatan.get(id);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const updated: CatatanRecord = CatatanSchema.parse({
    ...existing,
    judul: '',
    kontenHtml: '',
    teksPolos: '',
    lampiranIds: [],
    isDeleted: true,
    deletedAt: null,
    updatedAt: nowIso,
    statusCatatan: 'dibuang',
  });

  await db.transaction('rw', db.catatan, db.outbox, async () => {
    await db.catatan.put(updated);
    await enqueueCatatanOutbox(updated);
  });

  return updated;
}

export async function archiveCatatanBatch(ids: readonly string[]): Promise<number> {
  if (ids.length === 0) return 0;
  return db.transaction('rw', db.catatan, db.outbox, async () => {
    const nowIso = new Date().toISOString();
    let count = 0;
    for (const id of ids) {
      const existing = await db.catatan.get(id);
      if (!existing || existing.statusCatatan === 'dibuang' || existing.isDeleted) continue;
      const updated: CatatanRecord = CatatanSchema.parse({
        ...existing,
        isDeleted: false,
        deletedAt: null,
        updatedAt: nowIso,
        statusCatatan: 'diarsipkan',
      });
      await db.catatan.put(updated);
      await enqueueCatatanOutbox(updated);
      count += 1;
    }
    return count;
  });
}

export async function unarchiveCatatanRecord(id: string): Promise<CatatanRecord | null> {
  const existing = await db.catatan.get(id);
  if (!existing || existing.statusCatatan === 'dibuang') return null;

  const nowIso = new Date().toISOString();
  const updated: CatatanRecord = CatatanSchema.parse({
    ...existing,
    isDeleted: false,
    deletedAt: null,
    updatedAt: nowIso,
    statusCatatan: 'aktif',
  });

  await db.transaction('rw', db.catatan, db.outbox, async () => {
    await db.catatan.put(updated);
    await enqueueCatatanOutbox(updated);
  });

  return updated;
}

export async function trashCatatanBatch(ids: readonly string[]): Promise<number> {
  if (ids.length === 0) return 0;
  return db.transaction('rw', db.catatan, db.outbox, async () => {
    const nowIso = new Date().toISOString();
    let count = 0;
    for (const id of ids) {
      const existing = await db.catatan.get(id);
      if (!existing || existing.statusCatatan === 'dibuang') continue;
      const updated: CatatanRecord = CatatanSchema.parse({
        ...existing,
        isDeleted: true,
        deletedAt: nowIso,
        updatedAt: nowIso,
        statusCatatan: 'dihapus',
      });
      await db.catatan.put(updated);
      await enqueueCatatanOutbox(updated);
      count += 1;
    }
    return count;
  });
}

export async function moveCatatanKoleksiBatch(
  ids: readonly string[],
  koleksiId: string | null,
): Promise<number> {
  if (ids.length === 0) return 0;
  return db.transaction('rw', db.catatan, db.outbox, async () => {
    const nowIso = new Date().toISOString();
    let count = 0;
    for (const id of ids) {
      const existing = await db.catatan.get(id);
      if (!existing || existing.statusCatatan === 'dibuang' || existing.isDeleted) continue;
      const updated: CatatanRecord = CatatanSchema.parse({
        ...existing,
        koleksiId,
        updatedAt: nowIso,
      });
      await db.catatan.put(updated);
      await enqueueCatatanOutbox(updated);
      count += 1;
    }
    return count;
  });
}

/** Mengambil seluruh catatan lokal (aktif & di Sampah, tidak termasuk yang sudah dibuang permanen) untuk ekspor cadangan. */
export async function listAllCatatanForBackup(): Promise<CatatanRecord[]> {
  const all = await db.catatan.toArray();
  return all.filter((item) => item.statusCatatan !== 'dibuang');
}

export interface ImportCatatanBatchResult {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
}

/**
 * Menggabungkan catatan hasil validasi cadangan `.json` ke IndexedDB secara atomik
 * dan memasukkan setiap catatan yang ditambahkan/diperbarui ke antrean outbox.
 */
export async function mergeImportedCatatanWithOutbox(
  importedNotes: readonly CatatanRecord[],
): Promise<ImportCatatanBatchResult> {
  return db.transaction('rw', db.catatan, db.outbox, async () => {
    const existingNotes = await db.catatan.toArray();
    const plan = planBackupMerge(existingNotes, importedNotes);

    for (const record of plan.recordsToUpsert) {
      const validated = CatatanSchema.parse(record);
      await db.catatan.put(validated);
      await enqueueCatatanOutbox(validated);
    }

    return {
      addedCount: plan.addedCount,
      updatedCount: plan.updatedCount,
      skippedCount: plan.skippedCount,
    };
  });
}
