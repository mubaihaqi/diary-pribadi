import { META_KEYS, getMetaValue, setMetaValue, type CatatanRecord, type KoleksiItem } from './database';

export interface KoleksiState {
  /** ISO; string kosong = belum pernah diubah (daftar bawaan) sehingga versi remote menang. */
  updatedAt: string;
  items: KoleksiItem[];
}

/** Empat koleksi awal dari kategori lama; id tetap agar catatan lama otomatis masuk. */
export const DEFAULT_KOLEKSI: readonly KoleksiItem[] = [
  { id: 'kat-lihat', nama: 'Lihat', warna: 'biru', dibuatPada: '' },
  { id: 'kat-dengar', nama: 'Dengar', warna: 'mint', dibuatPada: '' },
  { id: 'kat-tulis', nama: 'Tulis', warna: 'lavender', dibuatPada: '' },
  { id: 'kat-makan', nama: 'Makan', warna: 'kuning', dibuatPada: '' },
];

export const MAX_KOLEKSI = 30;
export const MAX_NAMA_KOLEKSI = 24;

const WARNA_VALID = new Set(['putih', 'mint', 'kuning', 'pink', 'biru', 'teal', 'coral', 'lavender']);

export function defaultKoleksiState(): KoleksiState {
  return { updatedAt: '', items: DEFAULT_KOLEKSI.map((item) => ({ ...item })) };
}

/** Parsing aman untuk nilai JSON dari meta lokal atau baris `settings` di Sheets. */
export function parseKoleksiState(raw: string | null | undefined): KoleksiState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<KoleksiState>;
    if (!Array.isArray(parsed.items)) return null;
    const seen = new Set<string>();
    const items: KoleksiItem[] = [];
    for (const item of parsed.items) {
      if (!item || typeof item.id !== 'string' || typeof item.nama !== 'string') continue;
      if (seen.has(item.id) || !item.id.trim() || !item.nama.trim()) continue;
      seen.add(item.id);
      items.push({
        id: item.id,
        nama: item.nama.trim().slice(0, MAX_NAMA_KOLEKSI),
        warna: WARNA_VALID.has(item.warna) ? item.warna : 'mint',
        dibuatPada: typeof item.dibuatPada === 'string' ? item.dibuatPada : '',
      });
    }
    return { updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '', items: items.slice(0, MAX_KOLEKSI) };
  } catch {
    return null;
  }
}

export function serializeKoleksiState(state: KoleksiState): string {
  return JSON.stringify(state);
}

/**
 * Gabungkan versi lokal & remote (last-write-wins per daftar).
 * Mengembalikan pemenang dan arah sinkron yang diperlukan.
 */
export function mergeKoleksiState(
  local: KoleksiState,
  remote: KoleksiState | null
): { winner: KoleksiState; action: 'push' | 'pull' | 'none' } {
  if (!remote) return { winner: local, action: local.updatedAt ? 'push' : 'none' };
  if (remote.updatedAt === local.updatedAt) return { winner: local, action: 'none' };
  return remote.updatedAt > local.updatedAt
    ? { winner: remote, action: 'pull' }
    : { winner: local, action: 'push' };
}

/** Koleksi efektif catatan: catatan lama (tanpa pilihan) mengikuti kategori lamanya. */
export function resolveKoleksiId(note: Pick<CatatanRecord, 'koleksiId' | 'kategori'>): string | null {
  if (note.koleksiId !== undefined) return note.koleksiId;
  return `kat-${note.kategori.toLowerCase()}`;
}

export function createKoleksiId(): string {
  return `kol-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function loadKoleksiState(): Promise<KoleksiState> {
  return parseKoleksiState(await getMetaValue(META_KEYS.KOLEKSI_LIST)) ?? defaultKoleksiState();
}

export async function persistKoleksiState(state: KoleksiState): Promise<void> {
  await setMetaValue(META_KEYS.KOLEKSI_LIST, serializeKoleksiState(state));
}

/** Tambahkan koleksi dari cadangan yang belum ada secara lokal (koleksi lokal tidak ditimpa). */
export function unionKoleksi(local: KoleksiState, incoming: KoleksiState | null): KoleksiState | null {
  if (!incoming) return null;
  const known = new Set(local.items.map((k) => k.id));
  const knownNames = new Set(local.items.map((k) => k.nama.toLocaleLowerCase('id-ID')));
  const additions = incoming.items.filter(
    (k) => !known.has(k.id) && !knownNames.has(k.nama.toLocaleLowerCase('id-ID'))
  );
  if (additions.length === 0) return null;
  return { updatedAt: new Date().toISOString(), items: [...local.items, ...additions].slice(0, MAX_KOLEKSI) };
}

export const FILTER_TANPA = 'tanpa';

/**
 * Tentukan tag default saat user menekan `+` dari layar utama:
 * hanya aktif jika sedang berada di tab Beranda dengan filter tag spesifik terpilih.
 */
export function resolveDefaultKoleksiForNewNote(
  activeTab: 'beranda' | 'profil',
  filterKoleksiId: string | null,
  koleksiList: ReadonlyArray<Pick<KoleksiItem, 'id'>>
): string | null {
  if (activeTab !== 'beranda') return null;
  if (!filterKoleksiId || filterKoleksiId === FILTER_TANPA) return null;
  return koleksiList.some((item) => item.id === filterKoleksiId) ? filterKoleksiId : null;
}

/** `null` = semua; `'tanpa'` = tanpa koleksi / koleksinya sudah dihapus; selain itu id koleksi. */
export function matchesKoleksiFilter(
  note: Pick<CatatanRecord, 'koleksiId' | 'kategori'>,
  filter: string | null,
  validIds: ReadonlySet<string>
): boolean {
  if (filter === null) return true;
  const id = resolveKoleksiId(note);
  const effective = id && validIds.has(id) ? id : null;
  return filter === FILTER_TANPA ? effective === null : effective === filter;
}

export function countNotesPerKoleksi(
  notes: ReadonlyArray<Pick<CatatanRecord, 'koleksiId' | 'kategori'>>,
  validIds: ReadonlySet<string>
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const note of notes) {
    const id = resolveKoleksiId(note);
    const key = id && validIds.has(id) ? id : FILTER_TANPA;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
