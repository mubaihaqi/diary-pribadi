import { z } from 'zod';
import { createCatatanId } from './catatanRepo';
import { db, type MediaRecord } from './database';

export const MediaMetadataSchema = z.object({
  id: z.string().min(1),
  catatanId: z.string(),
  tipe: z.enum(['foto', 'audio', 'profil']),
  namaFile: z.string().min(1),
  mimeType: z.string().min(1),
  ukuran: z.number().nonnegative(),
  driveFileId: z.string().nullable(),
  statusUnggah: z.enum(['lokal', 'mengunggah', 'tersinkron', 'gagal', 'dihapus']),
  createdAt: z.string().min(1),
  updatedAt: z.string().optional(),
  isDeleted: z.boolean().optional(),
  deletedAt: z.string().nullable().optional(),
});

async function enqueueMediaOutbox(record: MediaRecord, aksi: 'upsert' | 'delete'): Promise<void> {
  const existing = await db.outbox.where('entitasId').equals(record.id).toArray();
  const staleIds = existing.filter((x) => x.entitas === 'media').map((x) => x.id);
  if (staleIds.length > 0) {
    await db.outbox.bulkDelete(staleIds);
  }

  // Jangan simpan Blob di payloadJson agar antrean ringan (blob tetap diambil dari db.media)
  const { blob: _omitBlob, ...metadataOnly } = record;
  await db.outbox.put({
    id: createCatatanId(),
    entitas: 'media',
    entitasId: record.id,
    aksi,
    payloadJson: JSON.stringify(metadataOnly),
    percobaan: 0,
    berikutnyaPada: Date.now(),
    createdAt: new Date().toISOString(),
  });
}

export async function addLocalMedia(input: {
  catatanId: string;
  tipe: 'foto' | 'audio';
  namaFile: string;
  mimeType: string;
  ukuran: number;
  blob: Blob;
}): Promise<MediaRecord> {
  const nowIso = new Date().toISOString();
  const record: MediaRecord = {
    id: createCatatanId(),
    catatanId: input.catatanId,
    tipe: input.tipe,
    namaFile: input.namaFile,
    mimeType: input.mimeType,
    ukuran: input.ukuran,
    driveFileId: null,
    statusUnggah: 'lokal',
    blob: input.blob,
    createdAt: nowIso,
    updatedAt: nowIso,
    isDeleted: false,
    deletedAt: null,
  };

  MediaMetadataSchema.parse(record);

  await db.transaction('rw', db.media, db.outbox, async () => {
    await db.media.put(record);
    await enqueueMediaOutbox(record, 'upsert');
  });

  return record;
}

export async function listMediaForCatatan(catatanId: string): Promise<MediaRecord[]> {
  const rows = await db.media.where('catatanId').equals(catatanId).toArray();
  return rows
    .filter((item) => !item.isDeleted && item.statusUnggah !== 'dihapus')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function listAllActiveMedia(): Promise<MediaRecord[]> {
  const all = await db.media.toArray();
  return all.filter((item) => !item.isDeleted && item.statusUnggah !== 'dihapus');
}

export async function softDeleteLocalMedia(mediaId: string): Promise<MediaRecord | null> {
  const existing = await db.media.get(mediaId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const updated: MediaRecord = {
    ...existing,
    statusUnggah: 'dihapus',
    isDeleted: true,
    deletedAt: nowIso,
    updatedAt: nowIso,
  };

  await db.transaction('rw', db.media, db.outbox, async () => {
    await db.media.put(updated);
    await enqueueMediaOutbox(updated, 'delete');
  });

  return updated;
}

/**
 * Tandai seluruh lampiran sebuah catatan sebagai terhapus (soft delete).
 * Dipakai saat catatan dibuang permanen: baris `media` di Sheets tetap ada dengan
 * penanda `is_deleted`/`status_unggah = dihapus`, dan berkas Drive dipindahkan ke sampah
 * Drive (bukan dihapus permanen) sehingga tetap ada mekanisme pemulihan.
 */
export async function softDeleteMediaForCatatan(
  catatanId: string
): Promise<MediaRecord[]> {
  const rows = await db.media.where('catatanId').equals(catatanId).toArray();
  const nowIso = new Date().toISOString();

  const updatedRows = rows
    .filter((item) => !item.isDeleted && item.statusUnggah !== 'dihapus')
    .map<MediaRecord>((item) => {
      // Lepas blob lokal: lampiran sudah dibuang permanen sehingga tidak perlu
      // menyimpan salinan berkas di perangkat.
      const { blob: _omitBlob, ...metadataOnly } = item;
      return {
        ...metadataOnly,
        statusUnggah: 'dihapus' as const,
        isDeleted: true,
        deletedAt: nowIso,
        updatedAt: nowIso,
      };
    });

  if (updatedRows.length === 0) return [];

  await db.transaction('rw', db.media, db.outbox, async () => {
    for (const row of updatedRows) {
      await db.media.put(row);
      await enqueueMediaOutbox(row, 'delete');
    }
  });

  return updatedRows;
}

export async function cacheDownloadedMediaBlob(mediaId: string, blob: Blob): Promise<MediaRecord | null> {
  const existing = await db.media.get(mediaId);
  if (!existing) return null;

  const updated: MediaRecord = {
    ...existing,
    blob,
    ukuran: blob.size || existing.ukuran,
    statusUnggah: 'tersinkron',
  };
  await db.media.put(updated);
  return updated;
}
