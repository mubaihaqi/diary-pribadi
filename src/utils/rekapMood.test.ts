import { describe, expect, it } from 'vitest';
import type { CatatanRecord } from '../db/database';
import { buildWeeklyRecap, countMoodsForMonth, RECAP_HEADERS } from './rekapMood';
import { computeDailyMoods } from '../components/KalenderBulanan';

function note(partial: Partial<CatatanRecord>): CatatanRecord {
  return {
    id: Math.random().toString(36).slice(2),
    tanggal: '2026-12-02',
    kategori: 'Tulis',
    judul: 'x',
    kontenHtml: '',
    teksPolos: '',
    font: 'Sans',
    lampiranIds: [],
    createdAt: '2026-12-02T08:00:00.000Z',
    updatedAt: '2026-12-02T08:00:00.000Z',
    isDeleted: false,
    deletedAt: null,
    statusCatatan: 'aktif',
    mood: null,
    ...partial,
  };
}

describe('buildWeeklyRecap', () => {
  it('mengelompokkan per minggu Senin–Minggu, terbaru dulu, dan mengabaikan Sampah', () => {
    const rows = buildWeeklyRecap(
      [
        note({ tanggal: '2026-11-30', mood: 'Senang', kategori: 'Lihat' }), // Senin
        note({ tanggal: '2026-12-06', mood: 'Senang' }), // Minggu, minggu yang sama
        note({ tanggal: '2026-12-02' }),
        note({ tanggal: '2026-12-08', mood: 'Lelah', kategori: 'Makan' }), // minggu berikutnya
        note({ tanggal: '2026-12-03', mood: 'Marah', isDeleted: true, statusCatatan: 'dihapus' }),
      ],
      new Date(2026, 11, 9, 10, 0)
    );
    const col = (name: string) => RECAP_HEADERS.indexOf(name as (typeof RECAP_HEADERS)[number]);
    expect(rows[0]).toEqual([...RECAP_HEADERS]);
    expect(rows).toHaveLength(3);
    expect(rows[1][0]).toBe('2026-12-07');
    expect(rows[1][col('mood_lelah')]).toBe('1');
    expect(rows[1][col('kategori_makan')]).toBe('1');
    expect(rows[2].slice(0, 3)).toEqual(['2026-11-30', '2026-12-06', '3']);
    expect(rows[2][col('mood_senang')]).toBe('2');
    expect(rows[2][col('mood_marah')]).toBe('0');
    expect(rows[2][col('tanpa_mood')]).toBe('1');
    expect(rows[2][col('diperbarui_pada')]).toBe('2026-12-09 10:00');
  });
});

describe('countMoodsForMonth', () => {
  it('menghitung mood bulan ini saja', () => {
    const result = countMoodsForMonth(
      [note({ tanggal: '2026-12-01', mood: 'Tenang' }), note({ tanggal: '2026-12-15', mood: 'Tenang' }), note({ tanggal: '2026-12-20' }), note({ tanggal: '2026-11-30', mood: 'Sedih' })],
      '2026-12'
    );
    expect(result.counts.Tenang).toBe(2);
    expect(result.counts.Sedih).toBe(0);
    expect(result).toMatchObject({ withMood: 2, total: 3 });
  });
});

describe('computeDailyMoods', () => {
  it('memilih mood paling sering, bila seri yang terbaru', () => {
    const map = computeDailyMoods([
      note({ tanggal: '2026-12-02', mood: 'Lelah', updatedAt: '2026-12-02T09:00:00Z' }),
      note({ tanggal: '2026-12-02', mood: 'Senang', updatedAt: '2026-12-02T10:00:00Z' }),
      note({ tanggal: '2026-12-03', mood: 'Sedih' }),
      note({ tanggal: '2026-12-03', mood: 'Sedih' }),
      note({ tanggal: '2026-12-03', mood: 'Marah', updatedAt: '2026-12-03T23:00:00Z' }),
      note({ tanggal: '2026-12-04' }),
    ]);
    expect(map.get('2026-12-02')).toBe('Senang');
    expect(map.get('2026-12-03')).toBe('Sedih');
    expect(map.has('2026-12-04')).toBe(false);
  });
});
