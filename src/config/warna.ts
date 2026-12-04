import type { WarnaCatatan } from '../db/database';

export interface WarnaOption {
  id: WarnaCatatan;
  label: string;
  /** Warna isi kartu (variabel CSS, menyesuaikan tema terang/gelap). */
  fill: string;
  /** Titik penanda / latar chip tag saat aktif — warna pekat agar terbaca di kedua tema. */
  dot: string;
  /** Warna teks kontras di atas `dot`. */
  onDot: string;
}

export const WARNA_OPTIONS: readonly WarnaOption[] = [
  { id: 'putih', label: 'Putih', fill: 'var(--note-putih)', dot: '#c4c9cf', onDot: '#1e1e1e' },
  { id: 'mint', label: 'Mint', fill: 'var(--note-mint)', dot: '#49b0ac', onDot: '#1e1e1e' },
  { id: 'kuning', label: 'Kuning', fill: 'var(--note-kuning)', dot: '#ffdf1c', onDot: '#1e1e1e' },
  { id: 'pink', label: 'Pink', fill: 'var(--note-pink)', dot: '#f2a7a7', onDot: '#1e1e1e' },
  { id: 'biru', label: 'Biru', fill: 'var(--note-biru)', dot: '#7cc4ef', onDot: '#1e1e1e' },
  { id: 'teal', label: 'Teal', fill: 'var(--note-teal)', dot: '#418785', onDot: '#ffffff' },
  { id: 'coral', label: 'Coral', fill: 'var(--note-coral)', dot: '#e58e8e', onDot: '#1e1e1e' },
  { id: 'lavender', label: 'Lavender', fill: 'var(--note-lavender)', dot: '#a99be0', onDot: '#1e1e1e' },
];

export function getWarnaOption(id: WarnaCatatan | null | undefined): WarnaOption | undefined {
  return id ? WARNA_OPTIONS.find((opt) => opt.id === id) : undefined;
}
