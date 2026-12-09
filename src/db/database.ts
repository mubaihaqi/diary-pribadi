import Dexie, { type Table } from 'dexie';

export type KategoriCatatan = 'Lihat' | 'Dengar' | 'Tulis' | 'Makan';
export type FontCatatan =
  | 'Sans'
  | 'Serif'
  | 'Script'
  | 'Rounded'
  | 'Typewriter'
  | 'Hand'
  | 'Lexend'
  | 'Book';

export const FONT_CLASS_MAP: Record<FontCatatan, string> = {
  Sans: 'font-sans',
  Serif: 'font-serif',
  Script: 'font-script',
  Rounded: 'font-rounded',
  Typewriter: 'font-typewriter',
  Hand: 'font-hand',
  Lexend: 'font-lexend',
  Book: 'font-book',
};

export function getFontClass(font: FontCatatan | string | null | undefined): string {
  if (font && font in FONT_CLASS_MAP) {
    return FONT_CLASS_MAP[font as FontCatatan];
  }
  return 'font-sans';
}
export type MoodCatatan = 'Senang' | 'Tenang' | 'Semangat' | 'Lelah' | 'Sedih' | 'Marah';
export type WarnaCatatan = 'putih' | 'mint' | 'kuning' | 'pink' | 'biru' | 'teal' | 'coral' | 'lavender';
export type TemaLatarCatatan = 'putih' | 'warm' | 'abu';
export type TeksturKertasCatatan = 'polos' | 'titik' | 'garis' | 'kotak';

/** Koleksi buatan pengguna (pengganti tag kategori). Satu catatan = maksimal satu koleksi. */
export interface KoleksiItem {
  id: string;
  nama: string;
  warna: WarnaCatatan;
  dibuatPada: string;
}

/**
 * Status siklus hidup catatan.
 * - `aktif`      : catatan normal, tampil di Beranda.
 * - `diarsipkan` : disimpan di Arsip (tersembunyi dari Beranda, tidak dianggap Sampah).
 * - `dihapus`    : ada di Sampah, masih bisa dipulihkan.
 * - `dibuang`    : dihapus permanen, isi dikosongkan dan tidak dapat dipulihkan lagi.
 */
export type StatusCatatan = 'aktif' | 'diarsipkan' | 'dihapus' | 'dibuang';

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
  /** Stiker mood opsional; `null`/kosong bila belum dipilih (catatan lama). */
  mood?: MoodCatatan | null;
  /** Warna kartu pilihan pengguna; `null`/kosong = otomatis (mood/pastel). */
  warna?: WarnaCatatan | null;
  /**
   * Koleksi catatan. `undefined` = catatan lama → mengikuti kategori lama (`kat-<kategori>`);
   * `null` = sengaja tanpa koleksi.
   */
  koleksiId?: string | null;
  /** Tema latar kertas editor (`putih` | `warm` | `abu`). */
  temaLatar?: TemaLatarCatatan | null;
  /** Tekstur kertas editor (`polos` | `titik` | `garis` | `kotak`). */
  teksturKertas?: TeksturKertasCatatan | null;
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

export type PoinJenis = 'dapat' | 'makan';
export type PoinSumber = 'catatan' | 'quran' | 'quran-streak' | 'makan';

export interface PoinRecord {
  id: string;
  tanggal: string;
  jenis: PoinJenis;
  sumber: PoinSumber;
  refId: string;
  poin: number;
  createdAt: string;
  updatedAt: string;
}

export interface OutboxRecord {
  id: string;
  entitas: 'catatan' | 'media' | 'settings' | 'poin';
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
  poin!: Table<PoinRecord, string>;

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
    this.version(4).stores({
      catatan: 'id, tanggal, kategori, updatedAt, isDeleted, statusCatatan',
      media: 'id, catatanId, tipe, statusUnggah, isDeleted',
      outbox: 'id, entitas, entitasId, berikutnyaPada',
      meta: 'key',
      poin: 'id, tanggal, jenis, sumber',
    });
  }
}

export const db = new DiaryDatabase();

export const META_KEYS = {
  PIN_HASH: 'pin_hash',
  PIN_ENABLED: 'pin_enabled',
  AUTO_LOCK_TIMEOUT: 'auto_lock_timeout',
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

  // Tahap 6 — Preferensi tema & skala UI
  THEME_MODE: 'theme_mode',
  UI_SCALE: 'ui_scale',

  // Jadwal Google Calendar & Widget Beranda
  CALENDAR_CACHE: 'calendar_cache',
  CALENDAR_ENABLED: 'calendar_enabled',
  CALENDAR_CARD_VISIBLE: 'calendar_card_visible',
  MOTIVATION_CARD_VISIBLE: 'motivation_card_visible',
  BERANDA_KARTU_MODE: 'beranda_kartu_mode',

  // Daftar koleksi (JSON { updatedAt, items })
  KOLEKSI_LIST: 'koleksi_list',

  // Latar belakang foto Beranda & Profil (lokal perangkat, tidak disinkronkan)
  HOME_BG_IMAGE: 'home_bg_image',
  HOME_BG_SETTINGS: 'home_bg_settings',

  // Baku (Tahap 9–10): waktu mulai disinkronkan; sisanya lokal per perangkat
  BAKU_MULAI_PADA: 'baku_mulai_pada',
  BAKU_FLOAT_VISIBLE: 'baku_float_visible',
  BAKU_TERAKHIR_DIBUKA: 'baku_terakhir_dibuka',
  BAKU_PENETASAN_DILIHAT: 'baku_penetasan_dilihat',
  BAKU_TAHAP_DILIHAT: 'baku_tahap_dilihat',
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
