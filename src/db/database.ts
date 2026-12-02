import Dexie, { type Table } from 'dexie';

export type KategoriCatatan = 'Lihat' | 'Dengar' | 'Tulis' | 'Makan';
export type FontCatatan = 'Sans' | 'Serif' | 'Script';

/**
 * Status siklus hidup catatan (soft delete).
 * - `aktif`   : catatan normal, tampil di Beranda.
 * - `dihapus` : ada di Sampah, masih bisa dipulihkan.
 * - `dibuang` : dihapus permanen, isi dikosongkan dan tidak dapat dipulihkan lagi.
 */
export type StatusCatatan = 'aktif' | 'dihapus' | 'dibuang';

export interface CatatanRecord {
  id: string;
  tanggal: string;
  kategori: KategoriCatatan;
  judul: string;
  kontenHtml: string;
  teksPolos: string;
  font: FontCatatan;
  lampiranIds: string[];
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
  deletedAt: string | null;
  /** Penanda status soft delete; `aktif` bila catatan masih normal. */
  statusCatatan: StatusCatatan;
}

export interface MediaRecord {
  id: string;
  catatanId: string;
  tipe: 'foto' | 'audio' | 'profil';
  namaFile: string;
  mimeType: string;
  ukuran: number;
  driveFileId: string | null;
  statusUnggah: 'lokal' | 'mengunggah' | 'tersinkron' | 'gagal' | 'dihapus';
  blob?: Blob;
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string | null;
}

export interface OutboxRecord {
  id: string;
  entitas: 'catatan' | 'media' | 'settings';
  entitasId: string;
  aksi: 'upsert' | 'delete';
  payloadJson: string;
  percobaan: number;
  berikutnyaPada: number;
  createdAt: string;
}

export interface MetaRecord {
  key: string;
  value: string;
  updatedAt: number;
}

class DiaryDatabase extends Dexie {
  catatan!: Table<CatatanRecord, string>;
  media!: Table<MediaRecord, string>;
  outbox!: Table<OutboxRecord, string>;
  meta!: Table<MetaRecord, string>;

  constructor() {
    super('diary-pribadi-db');
    this.version(1).stores({
      catatan: 'id, tanggal, kategori, updatedAt, isDeleted',
      media: 'id, catatanId, tipe, statusUnggah',
      outbox: 'id, entitas, entitasId, berikutnyaPada',
      meta: 'key',
    });
    this.version(2).stores({
      catatan: 'id, tanggal, kategori, updatedAt, isDeleted',
      media: 'id, catatanId, tipe, statusUnggah, isDeleted',
      outbox: 'id, entitas, entitasId, berikutnyaPada',
      meta: 'key',
    });
    this.version(3).stores({
      catatan: 'id, tanggal, kategori, updatedAt, isDeleted, statusCatatan',
      media: 'id, catatanId, tipe, statusUnggah, isDeleted',
      outbox: 'id, entitas, entitasId, berikutnyaPada',
      meta: 'key',
    });
  }
}

export const db = new DiaryDatabase();

export const META_KEYS = {
  PIN_HASH: 'pin_hash',
  PIN_FAILED_ATTEMPTS: 'pin_failed_attempts',
  PIN_COOLDOWN_UNTIL: 'pin_cooldown_until',
  LAST_BACKGROUND_AT: 'last_background_at',

  // Tahap 3 — Google & Sinkronisasi
  GOOGLE_CONNECTED: 'google_connected',
  GOOGLE_EMAIL: 'google_email',
  GOOGLE_NAME: 'google_name',
  GOOGLE_PHOTO_URL: 'google_photo_url',
  ONBOARDING_SKIPPED: 'onboarding_skipped',
  DRIVE_ROOT_FOLDER_ID: 'drive_root_folder_id',
  DRIVE_FOTO_FOLDER_ID: 'drive_foto_folder_id',
  DRIVE_AUDIO_FOLDER_ID: 'drive_audio_folder_id',
  DRIVE_PROFIL_FOLDER_ID: 'drive_profil_folder_id',
  SHEETS_SPREADSHEET_ID: 'sheets_spreadsheet_id',
  SYNCED_NOTE_VERSIONS: 'synced_note_versions',
  LAST_SYNC_AT: 'last_sync_at',

  // Tahap 6 — Preferensi tema
  THEME_MODE: 'theme_mode',
} as const;

export async function getMetaValue(key: string): Promise<string | null> {
  const row = await db.meta.get(key);
  return row ? row.value : null;
}

export async function setMetaValue(key: string, value: string): Promise<void> {
  await db.meta.put({
    key,
    value,
    updatedAt: Date.now(),
  });
}

export async function deleteMetaValue(key: string): Promise<void> {
  await db.meta.delete(key);
}
