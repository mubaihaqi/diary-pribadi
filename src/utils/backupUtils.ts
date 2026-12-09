import { z } from 'zod';
import {
  CatatanSchema,
  FontCatatanSchema,
  KategoriSchema,
  MoodCatatanSchema,
  StatusCatatanSchema,
  TeksturKertasSchema,
  TemaLatarSchema,
  WarnaCatatanSchema,
} from '../db/catatanSchemas';
import { parseKoleksiState, type KoleksiState } from '../db/koleksiRepo';
import type { CatatanRecord, PoinRecord } from '../db/database';
import { gabungPoinRecord } from './bakuLogika';
import { extractPlainText, sanitizeCatatanHtml } from './catatanHelpers';

export const BACKUP_FORMAT_VERSION = 2;
export const BACKUP_APP_ID = 'mindnotes';
const ACCEPTED_BACKUP_APP_IDS = new Set([BACKUP_APP_ID, 'diary-pribadi']);
export const MAX_BACKUP_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

const RawImportedNoteSchema = z.object({
  id: z.string().trim().min(1, 'ID catatan kosong'),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  kategori: KategoriSchema,
  judul: z.string(),
  kontenHtml: z.string(),
  teksPolos: z.string().optional(),
  font: FontCatatanSchema.default('Sans'),
  lampiranIds: z.array(z.string()).default([]),
  createdAt: z.string().min(1, 'createdAt tidak boleh kosong'),
  updatedAt: z.string().min(1, 'updatedAt tidak boleh kosong'),
  isDeleted: z.boolean().default(false),
  deletedAt: z.string().nullable().default(null),
  statusCatatan: StatusCatatanSchema.optional(),
  mood: MoodCatatanSchema.nullable().optional(),
  warna: WarnaCatatanSchema.nullable().optional(),
  koleksiId: z.string().max(80).nullable().optional(),
  temaLatar: TemaLatarSchema.nullable().optional(),
  teksturKertas: TeksturKertasSchema.nullable().optional(),
});

const RawImportedPoinSchema = z.object({
  id: z.string().trim().min(1, 'ID poin kosong'),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal poin harus YYYY-MM-DD'),
  jenis: z.enum(['dapat', 'makan']),
  sumber: z.enum(['catatan', 'quran', 'quran-streak', 'makan']),
  refId: z.string().default(''),
  poin: z.number().int().nonnegative(),
  createdAt: z.string().min(1, 'createdAt poin tidak boleh kosong'),
  updatedAt: z.string().min(1, 'updatedAt poin tidak boleh kosong'),
});

const BackupEnvelopeSchema = z.object({
  app: z.string().optional(),
  formatVersion: z.number().int().optional(),
  exportedAt: z.string().optional(),
  totalCatatan: z.number().int().nonnegative().optional(),
  catatan: z.array(z.unknown()),
  koleksi: z.unknown().optional(),
  poin: z.array(z.unknown()).optional(),
});

export interface DiaryBackupPayload {
  app: typeof BACKUP_APP_ID;
  formatVersion: typeof BACKUP_FORMAT_VERSION;
  exportedAt: string;
  totalCatatan: number;
  catatan: CatatanRecord[];
  /** Daftar koleksi saat ekspor (opsional untuk berkas lama). */
  koleksi?: KoleksiState;
  /** Buku poin Baku (format v2, opsional). */
  poin?: PoinRecord[];
}

export interface BackupValidationResult {
  ok: true;
  notes: CatatanRecord[];
  exportedAt: string | null;
  koleksi: KoleksiState | null;
  poin: PoinRecord[];
}

export interface BackupValidationError {
  ok: false;
  errorMessage: string;
}

export interface BackupMergePlan {
  recordsToUpsert: CatatanRecord[];
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
}

/**
 * Menyusun objek cadangan `.json` dari seluruh catatan lokal IndexedDB.
 * Tidak menyertakan rahasia (PIN hash atau token Google).
 */
export function buildBackupPayload(
  notes: readonly CatatanRecord[],
  koleksi?: KoleksiState,
  poin?: readonly PoinRecord[],
): DiaryBackupPayload {
  const sorted = [...notes].sort((a, b) => {
    if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return {
    app: BACKUP_APP_ID,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    totalCatatan: sorted.length,
    catatan: sorted,
    ...(koleksi ? { koleksi } : {}),
    ...(poin && poin.length > 0 ? { poin: [...poin] } : {}),
  };
}

export function createBackupFilename(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `mindnotes-cadangan-${y}-${m}-${d}.json`;
}

/**
 * Memicu unduhan berkas JSON cadangan di browser tanpa meninggalkan blob URL menggantung.
 */
export function triggerJsonDownload(payload: DiaryBackupPayload, filename?: string): void {
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename ?? createBackupFilename();
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Memvalidasi isi file cadangan JSON secara ketat sebelum menyentuh database lokal.
 */
export function parseAndValidateBackupJson(
  rawText: string,
): BackupValidationResult | BackupValidationError {
  if (!rawText.trim()) {
    return { ok: false, errorMessage: 'Berkas cadangan kosong.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      errorMessage: 'Berkas tidak dapat dibaca sebagai JSON yang valid.',
    };
  }

  // Tolak array mentah atau objek tanpa field `catatan` yang valid.
  const envelopeCheck = BackupEnvelopeSchema.safeParse(parsed);
  if (!envelopeCheck.success) {
    return {
      ok: false,
      errorMessage:
        'Struktur berkas cadangan tidak dikenali. Pastikan berkas berasal dari Ekspor Cadangan Mindnotes (.json).',
    };
  }

  const envelope = envelopeCheck.data;
  if (envelope.app !== undefined && !ACCEPTED_BACKUP_APP_IDS.has(envelope.app)) {
    return {
      ok: false,
      errorMessage: `Berkas cadangan berasal dari aplikasi lain ("${envelope.app}"), bukan Mindnotes.`,
    };
  }

  if (envelope.formatVersion !== undefined && envelope.formatVersion > BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      errorMessage: `Versi format cadangan (${envelope.formatVersion}) lebih baru daripada versi aplikasi ini.`,
    };
  }

  if (envelope.catatan.length === 0) {
    return {
      ok: false,
      errorMessage: 'Berkas cadangan tidak berisi catatan apa pun untuk dipulihkan.',
    };
  }

  const dedupedById = new Map<string, CatatanRecord>();

  for (let i = 0; i < envelope.catatan.length; i += 1) {
    const itemResult = RawImportedNoteSchema.safeParse(envelope.catatan[i]);
    if (!itemResult.success) {
      const issue = itemResult.error.issues[0]?.message ?? 'struktur catatan tidak sesuai';
      return {
        ok: false,
        errorMessage: `Data catatan ke-${i + 1} tidak valid (${issue}). Impor dibatalkan agar data lokal tetap aman.`,
      };
    }

    const rawNote = itemResult.data;
    const derivedStatus =
      rawNote.statusCatatan ?? (rawNote.isDeleted ? 'dihapus' : 'aktif');
    const isDeletedNormalized =
      derivedStatus === 'dihapus' || derivedStatus === 'dibuang' ? true : false;
    const cleanHtml = sanitizeCatatanHtml(rawNote.kontenHtml);
    const plainText = rawNote.teksPolos?.trim()
      ? rawNote.teksPolos
      : extractPlainText(cleanHtml);

    const normalized = CatatanSchema.safeParse({
      id: rawNote.id,
      tanggal: rawNote.tanggal,
      kategori: rawNote.kategori,
      judul: rawNote.judul.trim(),
      kontenHtml: derivedStatus === 'dibuang' ? '' : cleanHtml,
      teksPolos: derivedStatus === 'dibuang' ? '' : plainText,
      font: rawNote.font,
      lampiranIds: derivedStatus === 'dibuang' ? [] : rawNote.lampiranIds,
      createdAt: rawNote.createdAt,
      updatedAt: rawNote.updatedAt,
      isDeleted: isDeletedNormalized,
      deletedAt: derivedStatus === 'dihapus' ? rawNote.deletedAt ?? rawNote.updatedAt : null,
      statusCatatan: derivedStatus,
      mood: rawNote.mood ?? null,
      warna: rawNote.warna ?? null,
      koleksiId: rawNote.koleksiId,
      temaLatar: rawNote.temaLatar ?? null,
      teksturKertas: rawNote.teksturKertas ?? null,
    });

    if (!normalized.success) {
      return {
        ok: false,
        errorMessage: `Catatan ke-${i + 1} gagal lolos pemeriksaan skema. Impor dibatalkan.`,
      };
    }

    const existingDup = dedupedById.get(normalized.data.id);
    if (!existingDup || normalized.data.updatedAt > existingDup.updatedAt) {
      dedupedById.set(normalized.data.id, normalized.data);
    }
  }

  const dedupedPoinById = new Map<string, PoinRecord>();
  if (envelope.poin) {
    for (let i = 0; i < envelope.poin.length; i += 1) {
      const poinResult = RawImportedPoinSchema.safeParse(envelope.poin[i]);
      if (!poinResult.success) {
        const issue = poinResult.error.issues[0]?.message ?? 'struktur poin tidak sesuai';
        return {
          ok: false,
          errorMessage: `Data poin ke-${i + 1} tidak valid (${issue}). Impor dibatalkan agar data lokal tetap aman.`,
        };
      }
      const row = poinResult.data;
      dedupedPoinById.set(row.id, gabungPoinRecord(dedupedPoinById.get(row.id), row));
    }
  }

  return {
    ok: true,
    notes: Array.from(dedupedById.values()),
    exportedAt: envelope.exportedAt ?? null,
    koleksi: envelope.koleksi ? parseKoleksiState(JSON.stringify(envelope.koleksi)) : null,
    poin: Array.from(dedupedPoinById.values()),
  };
}

/**
 * Merencanakan penggabungan aman antara catatan lokal dan catatan dari cadangan.
 * Catatan baru ditambahkan, catatan lebih baru diperbarui, dan suntingan lokal terbaru tetap terlindungi.
 */
export function planBackupMerge(
  existingNotes: readonly CatatanRecord[],
  importedNotes: readonly CatatanRecord[],
): BackupMergePlan {
  const existingMap = new Map<string, CatatanRecord>();
  for (const note of existingNotes) {
    existingMap.set(note.id, note);
  }

  const recordsToUpsert: CatatanRecord[] = [];
  let addedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  for (const imported of importedNotes) {
    const local = existingMap.get(imported.id);
    if (!local) {
      recordsToUpsert.push(imported);
      addedCount += 1;
      continue;
    }

    // Catatan yang dibuang permanen di lokal atau versi lokal >= cadangan dipertahankan.
    if (local.statusCatatan === 'dibuang' || local.updatedAt >= imported.updatedAt) {
      skippedCount += 1;
      continue;
    }

    recordsToUpsert.push(imported);
    updatedCount += 1;
  }

  return {
    recordsToUpsert,
    addedCount,
    updatedCount,
    skippedCount,
  };
}
