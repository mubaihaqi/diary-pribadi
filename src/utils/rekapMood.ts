import { endOfWeek, format, parseISO, startOfWeek } from 'date-fns';
import type { CatatanRecord, KategoriCatatan, MoodCatatan } from '../db/database';

export const MOOD_ORDER: readonly MoodCatatan[] = ['Senang', 'Tenang', 'Semangat', 'Lelah', 'Sedih', 'Marah'];
const KATEGORI_ORDER: readonly KategoriCatatan[] = ['Lihat', 'Dengar', 'Tulis', 'Makan'];

export const RECAP_HEADERS = [
  'minggu_mulai',
  'minggu_selesai',
  'total_catatan',
  ...MOOD_ORDER.map((m) => `mood_${m.toLowerCase()}`),
  'tanpa_mood',
  ...KATEGORI_ORDER.map((k) => `kategori_${k.toLowerCase()}`),
  'diperbarui_pada',
] as const;

/** Hanya catatan aktif (bukan di Sampah / dibuang) yang dihitung. */
function isActive(note: CatatanRecord): boolean {
  return !note.isDeleted && note.statusCatatan === 'aktif';
}

/**
 * Rekap mingguan (minggu dimulai Senin) berisi jumlah catatan per mood & kategori.
 * Baris diurutkan dari minggu terbaru. Mengembalikan header + baris data.
 */
export function buildWeeklyRecap(notes: readonly CatatanRecord[], now: Date = new Date()): string[][] {
  const weeks = new Map<string, { end: string; total: number; moods: Map<string, number>; kategori: Map<string, number>; tanpaMood: number }>();

  for (const note of notes) {
    if (!isActive(note)) continue;
    const day = parseISO(note.tanggal);
    const start = format(startOfWeek(day, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const week =
      weeks.get(start) ??
      {
        end: format(endOfWeek(day, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        total: 0,
        moods: new Map<string, number>(),
        kategori: new Map<string, number>(),
        tanpaMood: 0,
      };
    week.total += 1;
    if (note.mood) week.moods.set(note.mood, (week.moods.get(note.mood) ?? 0) + 1);
    else week.tanpaMood += 1;
    week.kategori.set(note.kategori, (week.kategori.get(note.kategori) ?? 0) + 1);
    weeks.set(start, week);
  }

  const updatedAt = format(now, "yyyy-MM-dd HH:mm");
  const rows = [...weeks.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([start, w]) => [
      start,
      w.end,
      String(w.total),
      ...MOOD_ORDER.map((m) => String(w.moods.get(m) ?? 0)),
      String(w.tanpaMood),
      ...KATEGORI_ORDER.map((k) => String(w.kategori.get(k) ?? 0)),
      updatedAt,
    ]);

  return [[...RECAP_HEADERS], ...rows];
}

/** Jumlah catatan per mood pada bulan tertentu (format `yyyy-MM`). */
export function countMoodsForMonth(
  notes: readonly CatatanRecord[],
  monthKey: string
): { counts: Record<MoodCatatan, number>; withMood: number; total: number } {
  const counts = Object.fromEntries(MOOD_ORDER.map((m) => [m, 0])) as Record<MoodCatatan, number>;
  let withMood = 0;
  let total = 0;
  for (const note of notes) {
    if (!isActive(note) || !note.tanggal.startsWith(monthKey)) continue;
    total += 1;
    if (note.mood) {
      counts[note.mood] += 1;
      withMood += 1;
    }
  }
  return { counts, withMood, total };
}
