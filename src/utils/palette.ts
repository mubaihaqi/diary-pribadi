export type PalettePreference =
  | 'teal'
  | 'ningguang-original'
  | 'ningguang-orchid'
  | 'mclaren-f1'
  | 'redbull-f1'
  | 'mclaren-silverstone';

export const PALETTE_STORAGE_KEY = 'mindnotes_palette';

export interface PaletteOption {
  id: PalettePreference;
  label: string;
  /** [primary, secondary, highlight, card] */
  dotsLight: readonly [string, string, string, string];
  dotsDark: readonly [string, string, string, string];
}

export const PALETTE_OPTIONS: ReadonlyArray<PaletteOption> = [
  {
    id: 'teal',
    label: 'Teal',
    dotsLight: ['#49b0ac', '#418785', '#ffdf1c', '#ffffff'],
    dotsDark: ['#6fd3c8', '#f2a65a', '#f2d45c', '#172120'],
  },
  {
    id: 'ningguang-original',
    label: 'Ningguang',
    dotsLight: ['#8F6A12', '#A63A3A', '#F2D27A', '#FFFFFF'],
    dotsDark: ['#E3B957', '#E07A6E', '#F2D27A', '#1C1A17'],
  },
  {
    id: 'ningguang-orchid',
    label: "Orchid's Evening Gown",
    dotsLight: ['#6B3FA0', '#B14A8A', '#F0D58A', '#FFFFFF'],
    dotsDark: ['#C9A8F0', '#E39AC8', '#E9C46A', '#1A1523'],
  },
  {
    id: 'mclaren-f1',
    label: 'Papaya & Anthracite',
    dotsLight: ['#FF8000', '#00A3E0', '#FFB84D', '#FFFFFF'],
    dotsDark: ['#FF8800', '#00B4D8', '#FFB84D', '#181B20'],
  },
  {
    id: 'redbull-f1',
    label: 'Navy & Red',
    dotsLight: ['#1E293B', '#DC2626', '#FDE047', '#FFFFFF'],
    dotsDark: ['#38BDF8', '#EF4444', '#FEF08A', '#111827'],
  },
  {
    id: 'mclaren-silverstone',
    label: 'Chrome & Retro',
    dotsLight: ['#64748B', '#F97316', '#FDBA74', '#FFFFFF'],
    dotsDark: ['#94A3B8', '#FB923C', '#FED7AA', '#171A21'],
  },
];

export const PALETTE_SURFACE_COLORS: Record<PalettePreference, { light: string; dark: string }> = {
  teal: { light: '#F7FBFA', dark: '#0f1514' },
  'ningguang-original': { light: '#FAF6EE', dark: '#131211' },
  'ningguang-orchid': { light: '#F8F4FB', dark: '#120E18' },
  'mclaren-f1': { light: '#F9F9F8', dark: '#101214' },
  'redbull-f1': { light: '#F4F6F9', dark: '#090D16' },
  'mclaren-silverstone': { light: '#F5F5F7', dark: '#0F1115' },
};

export function parsePalette(raw: string | null | undefined): PalettePreference {
  if (
    raw === 'teal' ||
    raw === 'ningguang-original' ||
    raw === 'ningguang-orchid' ||
    raw === 'mclaren-f1' ||
    raw === 'redbull-f1' ||
    raw === 'mclaren-silverstone'
  ) {
    return raw;
  }
  return 'teal';
}

export function readCachedPalette(): PalettePreference {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'teal';
    return parsePalette(window.localStorage.getItem(PALETTE_STORAGE_KEY));
  } catch {
    return 'teal';
  }
}

export function writeCachedPalette(palette: PalettePreference): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Abaikan bila localStorage terbatas
  }
}

export function applyPaletteToDocument(palette: PalettePreference): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.palette = palette;
}
