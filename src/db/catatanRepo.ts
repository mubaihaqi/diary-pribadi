import { z } from 'zod';
import {
  db,
  type CatatanRecord,
  type FontCatatan,
  type KategoriCatatan,
} from './database';
import { extractPlainText, sanitizeCatatanHtml } from '../utils/catatanHelpers';

export const KategoriSchema = z.enum(['Lihat', 'Dengar', 'Tulis', 'Makan']);
export const FontCatatanSchema = z.enum(['Sans', 'Serif', 'Script']);
export const StatusCatatanSchema = z.enum(['aktif', 'dihapus', 'dibuang']);

export const CatatanSchema = z.object({
  id: z.string().min(1),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kategori: KategoriSchema,
  judul: z.string(),
  kontenHtml: z.string(),
  teksPolos: z.string(),
  font: FontCatatanSchema,
  lampiranIds: z.array(z.string()),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  isDeleted: z.boolean(),
  deletedAt: z.string().nullable(),
  statusCatatan: StatusCatatanSchema.default('aktif'),
});

export interface SaveCatatanInput {
  id: string;
  tanggal: string;
  kategori: KategoriCatatan;
  judul: string;
  kontenHtml: string;
  font: FontCatatan;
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
    aksi: record.statusCatatan === 'aktif' ? 'upsert' : 'delete',
    payloadJson: JSON.stringify(record),
    percobaan: 0,
    berikutnyaPada: Date.now(),
    createdAt: new Date().toISOString(),
  });
}

export async function listActiveCatatan(): Promise<CatatanRecord[]> {
  const all = await db.catatan.toArray();
  return all
    .filter((item) => !item.isDeleted && item.statusCatatan !== 'dibuang')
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
    lampiranIds: input.lampiranIds ?? existing?.lampiranIds ?? [],
    createdAt: existing?.createdAt ?? input.createdAt ?? nowIso,
    updatedAt: nowIso,
    isDeleted: false,
    deletedAt: null,
    statusCatatan: 'aktif',
  };

  const validated = CatatanSchema.parse(candidate);

  await db.transaction('rw', db.catatan, db.outbox, async () => {
    await db.catatan.put(validated);
    await enqueueCatatanOutbox(validated);
  });

  return validated;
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
