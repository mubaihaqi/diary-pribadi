import { describe, expect, it } from 'vitest';
import { getWarnaOption } from '../config/warna';
import {
  DEFAULT_KOLEKSI,
  FILTER_TANPA,
  countNotesPerKoleksi,
  defaultKoleksiState,
  matchesKoleksiFilter,
  mergeKoleksiState,
  parseKoleksiState,
  resolveDefaultKoleksiForNewNote,
  resolveKoleksiId,
  serializeKoleksiState,
  unionKoleksi,
} from './koleksiRepo';

describe('koleksiRepo', () => {
  it('menyerialkan dan mem-parsing daftar koleksi dengan aman', () => {
    const state = {
      updatedAt: '2026-12-03T01:00:00.000Z',
      items: [
        ...DEFAULT_KOLEKSI,
        { id: 'kol-1', nama: '  Liburan Akhir Tahun  ', warna: 'coral' as const, dibuatPada: '2026-12-03T01:00:00.000Z' },
      ],
    };

    const parsed = parseKoleksiState(serializeKoleksiState(state));
    expect(parsed).not.toBeNull();
    expect(parsed?.items).toHaveLength(5);
    expect(parsed?.items[4].nama).toBe('Liburan Akhir Tahun');
    expect(getWarnaOption(parsed!.items[4].warna)?.dot).toBe('#e58e8e');
  });

  it('menyelesaikan koleksiId untuk catatan tanpa tag, catatan bertag, dan catatan lama', () => {
    expect(resolveKoleksiId({ koleksiId: 'kol-1', kategori: 'Tulis' })).toBe('kol-1');
    expect(resolveKoleksiId({ koleksiId: null, kategori: 'Tulis' })).toBeNull();
    expect(resolveKoleksiId({ koleksiId: undefined, kategori: 'Lihat' })).toBe('kat-lihat');
  });

  it('menghitung dan memfilter catatan per koleksi termasuk fallback tanpa koleksi', () => {
    const validIds = new Set(['kat-lihat', 'kol-1']);
    const notes = [
      { koleksiId: 'kol-1', kategori: 'Tulis' as const },
      { koleksiId: null, kategori: 'Tulis' as const },
      { koleksiId: 'kol-dihapus', kategori: 'Makan' as const },
      { koleksiId: undefined, kategori: 'Lihat' as const },
    ];

    const counts = countNotesPerKoleksi(notes, validIds);
    expect(counts.get('kol-1')).toBe(1);
    expect(counts.get('kat-lihat')).toBe(1);
    expect(counts.get(FILTER_TANPA)).toBe(2);

    expect(matchesKoleksiFilter(notes[0], 'kol-1', validIds)).toBe(true);
    expect(matchesKoleksiFilter(notes[0], 'kat-lihat', validIds)).toBe(false);
    expect(matchesKoleksiFilter(notes[1], FILTER_TANPA, validIds)).toBe(true);
    expect(matchesKoleksiFilter(notes[2], FILTER_TANPA, validIds)).toBe(true);
  });

  it('menggabungkan daftar koleksi remote/lokal dengan last-write-wins dan union cadangan', () => {
    const local = {
      updatedAt: '2026-12-03T05:00:00.000Z',
      items: [{ id: 'kol-local', nama: 'Kerja', warna: 'biru' as const, dibuatPada: '2026-12-03T05:00:00.000Z' }],
    };
    const olderRemote = {
      updatedAt: '2026-12-02T05:00:00.000Z',
      items: defaultKoleksiState().items,
    };
    const newerRemote = {
      updatedAt: '2026-12-03T06:00:00.000Z',
      items: [{ id: 'kol-remote', nama: 'Kesehatan', warna: 'mint' as const, dibuatPada: '2026-12-03T06:00:00.000Z' }],
    };

    expect(mergeKoleksiState(local, olderRemote).action).toBe('push');
    expect(mergeKoleksiState(local, newerRemote).action).toBe('pull');

    const unioned = unionKoleksi(local, newerRemote);
    expect(unioned?.items.map((k) => k.id)).toEqual(['kol-local', 'kol-remote']);
  });

  it('menurunkan tag default catatan baru dari filter aktif Beranda dengan aman', () => {
    const koleksi = [...DEFAULT_KOLEKSI, { id: 'kol-kerja', nama: 'Kerja', warna: 'biru' as const, dibuatPada: '' }];
    expect(resolveDefaultKoleksiForNewNote('beranda', 'kat-makan', koleksi)).toBe('kat-makan');
    expect(resolveDefaultKoleksiForNewNote('beranda', 'kol-kerja', koleksi)).toBe('kol-kerja');
    expect(resolveDefaultKoleksiForNewNote('beranda', null, koleksi)).toBeNull();
    expect(resolveDefaultKoleksiForNewNote('beranda', FILTER_TANPA, koleksi)).toBeNull();
    expect(resolveDefaultKoleksiForNewNote('beranda', 'kol-tidak-ada', koleksi)).toBeNull();
    expect(resolveDefaultKoleksiForNewNote('profil', 'kat-makan', koleksi)).toBeNull();
  });
});
