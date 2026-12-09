import { describe, expect, it } from 'vitest';
import { DAFTAR_AYAT } from '../data/ayatHarian';
import {
  ayatHariIni,
  formatRujukanAyat,
  formatTeksSalinAyat,
  hitungHariKeDalamTahun,
} from './ayatHarian';

describe('ayatHarian deterministik', () => {
  it('menghasilkan ayat yang sama untuk tanggal lokal yang sama (deterministik)', () => {
    const pagi = new Date(2026, 11, 9, 6, 15, 0);
    const malam = new Date(2026, 11, 9, 23, 55, 0);

    const a = ayatHariIni(pagi, DAFTAR_AYAT);
    const b = ayatHariIni(malam, DAFTAR_AYAT);

    expect(a).not.toBeNull();
    expect(a).toEqual(b);
  });

  it('berganti ayat saat ganti hari secara berurutan', () => {
    const hari1 = ayatHariIni(new Date(2026, 0, 1, 10, 0), DAFTAR_AYAT);
    const hari2 = ayatHariIni(new Date(2026, 0, 2, 10, 0), DAFTAR_AYAT);

    expect(hari1).toEqual(DAFTAR_AYAT[0]);
    expect(hari2).toEqual(DAFTAR_AYAT[1]);
    expect(hari1?.id).not.toBe(hari2?.id);
  });

  it('menangani 31 Desember pada tahun biasa dan tahun kabisat dengan benar', () => {
    const des31Biasa = new Date(2026, 11, 31, 12, 0);
    const des31Kabisat = new Date(2024, 11, 31, 12, 0);
    const feb29Kabisat = new Date(2024, 1, 29, 12, 0);
    const mar1Kabisat = new Date(2024, 2, 1, 12, 0);

    expect(hitungHariKeDalamTahun(des31Biasa)).toBe(365);
    expect(hitungHariKeDalamTahun(feb29Kabisat)).toBe(60);
    expect(hitungHariKeDalamTahun(mar1Kabisat)).toBe(61);
    expect(hitungHariKeDalamTahun(des31Kabisat)).toBe(366);

    expect(ayatHariIni(des31Biasa, DAFTAR_AYAT)).toEqual(
      DAFTAR_AYAT[(365 - 1) % DAFTAR_AYAT.length],
    );
    expect(ayatHariIni(des31Kabisat, DAFTAR_AYAT)).toEqual(
      DAFTAR_AYAT[(366 - 1) % DAFTAR_AYAT.length],
    );
    expect(ayatHariIni(feb29Kabisat, DAFTAR_AYAT)).toEqual(
      DAFTAR_AYAT[(60 - 1) % DAFTAR_AYAT.length],
    );
  });

  it('mengembalikan null untuk daftar kosong dan memformat salinan lengkap dengan rujukan', () => {
    expect(ayatHariIni(new Date(2026, 0, 1), [])).toBeNull();
    expect(DAFTAR_AYAT.length).toBe(30);

    const contoh = DAFTAR_AYAT[0];
    expect(formatRujukanAyat(contoh)).toBe(`${contoh.namaSurat}: ${contoh.ayat}`);
    const salinan = formatTeksSalinAyat(contoh);
    expect(salinan).toContain(contoh.arab);
    expect(salinan).toContain(contoh.terjemah);
    expect(salinan).toContain(`${contoh.namaSurat}: ${contoh.ayat}`);
  });
});
