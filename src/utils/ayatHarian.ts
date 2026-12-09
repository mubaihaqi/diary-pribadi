import type { AyatItem } from '../data/ayatHarian';

const MS_PER_DAY = 86_400_000;

/**
 * Menghitung nomor hari dalam tahun lokal (1..365 atau 1..366 pada tahun kabisat)
 * menggunakan komponen tanggal lokal via Date.UTC agar kebal terhadap pergeseran DST.
 */
export function hitungHariKeDalamTahun(tanggalLokal: Date): number {
  const tahun = tanggalLokal.getFullYear();
  const bulan = tanggalLokal.getMonth();
  const hari = tanggalLokal.getDate();
  const awalTahunUtc = Date.UTC(tahun, 0, 1);
  const hariIniUtc = Date.UTC(tahun, bulan, hari);
  return Math.floor((hariIniUtc - awalTahunUtc) / MS_PER_DAY) + 1;
}

/**
 * Memilih ayat harian secara deterministik murni dari tanggal lokal.
 */
export function ayatHariIni<T extends AyatItem>(
  tanggalLokal: Date,
  daftar: ReadonlyArray<T>,
): T | null {
  if (daftar.length === 0) return null;
  const hariKe = hitungHariKeDalamTahun(tanggalLokal);
  const indeks = (((hariKe - 1) % daftar.length) + daftar.length) % daftar.length;
  return daftar[indeks] ?? null;
}

export function formatRujukanAyat(item: Pick<AyatItem, 'namaSurat' | 'ayat'>): string {
  return `${item.namaSurat}: ${item.ayat}`;
}

export function formatTeksSalinAyat(
  item: Pick<AyatItem, 'arab' | 'terjemah' | 'namaSurat' | 'ayat'>,
): string {
  return `${item.arab}\n\n"${item.terjemah}"\n(${formatRujukanAyat(item)})`;
}
