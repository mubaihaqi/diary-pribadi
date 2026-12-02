import type { WarnaCatatan } from '../db/database';

export interface WarnaOption {
  id: WarnaCatatan;
  label: string;
  /** Warna isi kartu (variabel CSS, menyesuaikan tema terang/gelap). */
  fill: string;
  /** Titik penanda koleksi — warna pekat agar terbaca di kedua tema. */
  dot: string;
}

export const WARNA_OPTIONS: readonly WarnaOption[] = [
  { id: 'putih', label: 'Putih', fill: 'var(--note-putih)', dot: '#c4c9cf' },
  { id: 'mint', label: 'Mint', fill: 'var(--note-mint)', dot: '#49b0ac' },
  { id: 'kuning', label: 'Kuning', fill: 'var(--note-kuning)', dot: '#ffdf1c' },
  { id: 'pink', label: 'Pink', fill: 'var(--note-pink)', dot: '#f2a7a7' },
  { id: 'biru', label: 'Biru', fill: 'var(--note-biru)', dot: '#7cc4ef' },
  { id: 'teal', label: 'Teal', fill: 'var(--note-teal)', dot: '#418785' },
  { id: 'coral', label: 'Coral', fill: 'var(--note-coral)', dot: '#e58e8e' },
  { id: 'lavender', label: 'Lavender', fill: 'var(--note-lavender)', dot: '#a99be0' },
];

export function getWarnaOption(id: WarnaCatatan | null | undefined): WarnaOption | undefined {
  return id ? WARNA_OPTIONS.find((opt) => opt.id === id) : undefined;
}
