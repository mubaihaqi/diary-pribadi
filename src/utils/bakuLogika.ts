import { BAKU_KONFIG, type TahapBaku } from '../config/bakuKonfig';
import type { PoinRecord } from '../db/database';

const MS_PER_JAM = 3_600_000;

export const PESAN_BAKU_BUTUH_INTERNET =
  'Baku butuh internet untuk makan, supaya cookies-nya tidak dobel di perangkat lain.';

export function hitungJumlahKata(teksPolos: string): number {
  const bersih = teksPolos.trim();
  if (!bersih) return 0;
  return bersih.split(/\s+/).length;
}

export function hitungPoinCatatan(kata: number): number {
  if (!Number.isFinite(kata) || kata < BAKU_KONFIG.minKataCatatan) {
    return 0;
  }
  const kataBersih = Math.floor(kata);
  const bonus = Math.floor(
    (kataBersih - BAKU_KONFIG.minKataCatatan) / BAKU_KONFIG.kataPerBonus,
  );
  return Math.min(BAKU_KONFIG.poinCatatanDasar + bonus, BAKU_KONFIG.poinCatatanMaks);
}

/**
 * Memotong tambahan poin agar total poin harian tidak melampaui batas.
 * Selalu mengembalikan nilai >= 0.
 */
export function terapkanBatasHarian(
  tambahanDiinginkan: number,
  sudahTerpakaiHariIni: number,
  batasHarian: number = BAKU_KONFIG.batasHarianCatatan,
): number {
  if (!Number.isFinite(tambahanDiinginkan) || tambahanDiinginkan <= 0) return 0;
  const terpakai = Number.isFinite(sudahTerpakaiHariIni)
    ? Math.max(0, Math.floor(sudahTerpakaiHariIni))
    : 0;
  const batas = Number.isFinite(batasHarian) ? Math.max(0, Math.floor(batasHarian)) : 0;
  const sisa = Math.max(0, batas - terpakai);
  return Math.max(0, Math.min(Math.floor(tambahanDiinginkan), sisa));
}

function jumlahkanPoinByJenis(
  rows: ReadonlyArray<Pick<PoinRecord, 'jenis' | 'poin'>>,
  jenis: PoinRecord['jenis'],
): number {
  let total = 0;
  for (const row of rows) {
    if (row.jenis === jenis && Number.isFinite(row.poin) && row.poin > 0) {
      total += Math.floor(row.poin);
    }
  }
  return total;
}

export function totalDapat(rows: ReadonlyArray<Pick<PoinRecord, 'jenis' | 'poin'>>): number {
  return jumlahkanPoinByJenis(rows, 'dapat');
}

export function totalMakan(rows: ReadonlyArray<Pick<PoinRecord, 'jenis' | 'poin'>>): number {
  return jumlahkanPoinByJenis(rows, 'makan');
}

/**
 * Pengaman cadangan: total makan efektif untuk pertumbuhan tidak pernah melampaui total poin diterima.
 */
export function totalMakanAman(rows: ReadonlyArray<Pick<PoinRecord, 'jenis' | 'poin'>>): number {
  return Math.min(totalMakan(rows), totalDapat(rows));
}

export function persediaan(rows: ReadonlyArray<Pick<PoinRecord, 'jenis' | 'poin'>>): number {
  return Math.max(0, totalDapat(rows) - totalMakan(rows));
}

export function tahapDari(totalMakanEfektif: number): TahapBaku {
  const aman = Number.isFinite(totalMakanEfektif) ? Math.max(0, totalMakanEfektif) : 0;
  if (aman >= BAKU_KONFIG.ambangTahap.dewasa) return 'dewasa';
  if (aman >= BAKU_KONFIG.ambangTahap.remaja) return 'remaja';
  if (aman >= BAKU_KONFIG.ambangTahap.anak) return 'anak';
  return 'bayi';
}

export function sudahMenetas(
  mulaiPadaIso: string | null | undefined,
  sekarangMs: number = Date.now(),
): boolean {
  if (!mulaiPadaIso) return false;
  const mulaiMs = Date.parse(mulaiPadaIso);
  if (!Number.isFinite(mulaiMs) || !Number.isFinite(sekarangMs)) return false;
  return sekarangMs - mulaiMs >= BAKU_KONFIG.jamMenetas * MS_PER_JAM;
}

export function sisaWaktuMenetasMs(
  mulaiPadaIso: string | null | undefined,
  sekarangMs: number = Date.now(),
): number {
  if (!mulaiPadaIso) return BAKU_KONFIG.jamMenetas * MS_PER_JAM;
  const mulaiMs = Date.parse(mulaiPadaIso);
  if (!Number.isFinite(mulaiMs) || !Number.isFinite(sekarangMs)) {
    return BAKU_KONFIG.jamMenetas * MS_PER_JAM;
  }
  return Math.max(0, mulaiMs + BAKU_KONFIG.jamMenetas * MS_PER_JAM - sekarangMs);
}

export function bisaBeriMakan(params: {
  online: boolean;
  google: boolean;
  tersinkron: boolean;
  persediaan: number;
}): { boleh: boolean; alasan?: string } {
  if (!params.online || !params.google || !params.tersinkron) {
    return { boleh: false, alasan: PESAN_BAKU_BUTUH_INTERNET };
  }
  if (!Number.isFinite(params.persediaan) || params.persediaan <= 0) {
    return {
      boleh: false,
      alasan: 'Persediaan cookies sedang 0. Tulis catatan minimal 25 kata untuk menambah cookies.',
    };
  }
  return { boleh: true };
}

export function bisaMulaiTelur(params: {
  online: boolean;
  google: boolean;
  tersinkron: boolean;
  mulaiPada: string | null | undefined;
}): { boleh: boolean; alasan?: string } {
  if (params.mulaiPada) {
    return { boleh: false, alasan: 'Telur sudah dimulai.' };
  }
  if (!params.online || !params.google || !params.tersinkron) {
    return { boleh: false, alasan: PESAN_BAKU_BUTUH_INTERNET };
  }
  return { boleh: true };
}

/**
 * Menggabungkan dua baris buku poin dengan id sama:
 * - `dapat`: nilai `poin` terbesar menang (lintas perangkat tidak pernah menggandakan).
 * - `makan`: `updatedAt` terbaru menang.
 */
export function gabungPoinRecord(
  lokal: PoinRecord | undefined,
  remote: PoinRecord,
): PoinRecord {
  if (!lokal) return remote;

  if (remote.jenis === 'dapat' || lokal.jenis === 'dapat') {
    const pemenang = remote.poin > lokal.poin ? remote : lokal.poin > remote.poin ? lokal : remote.updatedAt >= lokal.updatedAt ? remote : lokal;
    return {
      ...pemenang,
      createdAt: lokal.createdAt <= remote.createdAt ? lokal.createdAt : remote.createdAt,
      updatedAt: lokal.updatedAt >= remote.updatedAt ? lokal.updatedAt : remote.updatedAt,
    };
  }

  return remote.updatedAt >= lokal.updatedAt ? remote : lokal;
}

/**
 * Untuk `baku_mulai_pada`: jika dua perangkat berbeda, waktu paling awal menang.
 */
export function pilihMulaiPadaTerawal(
  lokal: string | null | undefined,
  remote: string | null | undefined,
): string | null {
  const lokalTrim = lokal?.trim() || '';
  const remoteTrim = remote?.trim() || '';
  const lokalMs = lokalTrim ? Date.parse(lokalTrim) : NaN;
  const remoteMs = remoteTrim ? Date.parse(remoteTrim) : NaN;

  const lokalValid = Number.isFinite(lokalMs);
  const remoteValid = Number.isFinite(remoteMs);

  if (lokalValid && remoteValid) {
    return lokalMs <= remoteMs ? lokalTrim : remoteTrim;
  }
  if (lokalValid) return lokalTrim;
  if (remoteValid) return remoteTrim;
  return null;
}
