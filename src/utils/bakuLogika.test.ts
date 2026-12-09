import { describe, expect, it } from 'vitest';
import type { PoinRecord } from '../db/database';
import {
  bisaBeriMakan,
  bisaMulaiTelur,
  gabungPoinRecord,
  hitungJumlahKata,
  hitungPoinCatatan,
  persediaan,
  pilihMulaiPadaTerawal,
  sudahMenetas,
  tahapDari,
  terapkanBatasHarian,
  totalDapat,
  totalMakan,
  totalMakanAman,
} from './bakuLogika';

function buatPoin(overrides: Partial<PoinRecord> = {}): PoinRecord {
  return {
    id: 'dapat:catatan:n1',
    tanggal: '2026-12-09',
    jenis: 'dapat',
    sumber: 'catatan',
    refId: 'n1',
    poin: 3,
    createdAt: '2026-12-09T01:00:00.000Z',
    updatedAt: '2026-12-09T01:00:00.000Z',
    ...overrides,
  };
}

describe('bakuLogika — perhitungan poin & aturan Baku', () => {
  it('hitungPoinCatatan mengikuti batas kata 24/25/125/225/10000 dan hitungJumlahKata', () => {
    expect(hitungJumlahKata('')).toBe(0);
    expect(hitungJumlahKata('   satu   dua\ntiga  ')).toBe(3);

    expect(hitungPoinCatatan(0)).toBe(0);
    expect(hitungPoinCatatan(24)).toBe(0);
    expect(hitungPoinCatatan(25)).toBe(3);
    expect(hitungPoinCatatan(124)).toBe(3);
    expect(hitungPoinCatatan(125)).toBe(4);
    expect(hitungPoinCatatan(224)).toBe(4);
    expect(hitungPoinCatatan(225)).toBe(5);
    expect(hitungPoinCatatan(10_000)).toBe(5);
  });

  it('terapkanBatasHarian memotong tepat di batas 15 dan tidak pernah negatif', () => {
    expect(terapkanBatasHarian(3, 0)).toBe(3);
    expect(terapkanBatasHarian(5, 12)).toBe(3);
    expect(terapkanBatasHarian(5, 15)).toBe(0);
    expect(terapkanBatasHarian(5, 20)).toBe(0);
    expect(terapkanBatasHarian(-4, 0)).toBe(0);
  });

  it('penggabungan baris poin dengan id sama memilih terbesar untuk dapat dan tidak menggandakan', () => {
    const lokal = buatPoin({ id: 'dapat:catatan:abc', poin: 3, updatedAt: '2026-12-09T02:00:00.000Z' });
    const remote = buatPoin({ id: 'dapat:catatan:abc', poin: 5, updatedAt: '2026-12-09T01:30:00.000Z' });

    expect(gabungPoinRecord(lokal, remote).poin).toBe(5);
    expect(gabungPoinRecord(remote, lokal).poin).toBe(5);

    const rows = [gabungPoinRecord(lokal, remote)];
    expect(totalDapat(rows)).toBe(5);

    const makanLama = buatPoin({
      id: 'makan:1',
      jenis: 'makan',
      sumber: 'makan',
      refId: '',
      poin: 5,
      updatedAt: '2026-12-09T01:00:00.000Z',
    });
    const makanBaru = buatPoin({
      id: 'makan:1',
      jenis: 'makan',
      sumber: 'makan',
      refId: '',
      poin: 8,
      updatedAt: '2026-12-09T03:00:00.000Z',
    });
    expect(gabungPoinRecord(makanLama, makanBaru).poin).toBe(8);
  });

  it('tahapDari dan sudahMenetas tepat pada batas 99/100, 399/400, 999/1000, dan 24 jam', () => {
    expect(tahapDari(0)).toBe('bayi');
    expect(tahapDari(99)).toBe('bayi');
    expect(tahapDari(100)).toBe('anak');
    expect(tahapDari(399)).toBe('anak');
    expect(tahapDari(400)).toBe('remaja');
    expect(tahapDari(999)).toBe('remaja');
    expect(tahapDari(1000)).toBe('dewasa');

    const mulaiIso = '2026-12-09T00:00:00.000Z';
    const mulaiMs = Date.parse(mulaiIso);
    expect(sudahMenetas(null, mulaiMs)).toBe(false);
    expect(sudahMenetas(mulaiIso, mulaiMs + 24 * 3_600_000 - 1)).toBe(false);
    expect(sudahMenetas(mulaiIso, mulaiMs + 24 * 3_600_000)).toBe(true);
    expect(sudahMenetas(mulaiIso, mulaiMs + 25 * 3_600_000)).toBe(true);
  });

  it('bisaBeriMakan dan bisaMulaiTelur mengunci jika offline, belum login, belum tersinkron, atau persediaan 0', () => {
    expect(bisaBeriMakan({ online: false, google: true, tersinkron: true, persediaan: 5 }).boleh).toBe(false);
    expect(bisaBeriMakan({ online: true, google: false, tersinkron: true, persediaan: 5 }).boleh).toBe(false);
    expect(bisaBeriMakan({ online: true, google: true, tersinkron: false, persediaan: 5 }).boleh).toBe(false);
    expect(bisaBeriMakan({ online: true, google: true, tersinkron: true, persediaan: 0 }).boleh).toBe(false);
    expect(bisaBeriMakan({ online: true, google: true, tersinkron: true, persediaan: 3 }).boleh).toBe(true);

    expect(bisaMulaiTelur({ online: false, google: true, tersinkron: true, mulaiPada: null }).boleh).toBe(false);
    expect(bisaMulaiTelur({ online: true, google: true, tersinkron: true, mulaiPada: '2026-12-09T00:00:00.000Z' }).boleh).toBe(false);
    expect(bisaMulaiTelur({ online: true, google: true, tersinkron: true, mulaiPada: null }).boleh).toBe(true);
  });

  it('pengaman min(totalMakan, totalDapat) mencegah tahap melampaui poin diterima & waktu mulai terawal menang', () => {
    const rows = [
      buatPoin({ id: 'dapat:catatan:1', jenis: 'dapat', poin: 10 }),
      buatPoin({ id: 'makan:1', jenis: 'makan', sumber: 'makan', refId: '', poin: 120 }),
    ];

    expect(totalDapat(rows)).toBe(10);
    expect(totalMakan(rows)).toBe(120);
    expect(totalMakanAman(rows)).toBe(10);
    expect(tahapDari(totalMakanAman(rows))).toBe('bayi');
    expect(persediaan(rows)).toBe(0);

    expect(
      pilihMulaiPadaTerawal('2026-12-09T08:00:00.000Z', '2026-12-09T05:00:00.000Z'),
    ).toBe('2026-12-09T05:00:00.000Z');
    expect(pilihMulaiPadaTerawal(null, '2026-12-09T05:00:00.000Z')).toBe('2026-12-09T05:00:00.000Z');
  });
});
