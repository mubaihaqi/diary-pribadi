export const BAKU_KONFIG = {
  jamMenetas: 24,
  minKataCatatan: 25,
  poinCatatanDasar: 3,
  kataPerBonus: 100,
  poinCatatanMaks: 5,
  batasHarianCatatan: 15,
  poinHalamanQuran: 5,
  batasHalamanQuranPerHari: 10,
  bonusStreakMaks: 10,
  ambangTahap: { anak: 100, remaja: 400, dewasa: 1000 },
  jamMengantuk: 24,
} as const;

export type TahapBaku = 'bayi' | 'anak' | 'remaja' | 'dewasa';
