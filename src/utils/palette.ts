import {
  buildCustomCss,
  buildCustomSeeds,
  DEFAULT_CUSTOM_PALETTE,
  normalizeHexColor,
  type CustomPaletteInput,
  type CustomPaletteResult,
  type CustomPaletteTint,
} from '../theme/customPalette';

export const PALETTE_IDS = [
  'teal',
  'ningguang-original',
  'ningguang-orchid',
  'mclaren-f1',
  'redbull-f1',
  'mclaren-silverstone',
  'ocean',
  'sakura',
  'matcha',
  'sunset',
  'mocha',
  'graphite',
  'custom',
] as const;

export type PalettePreference = (typeof PALETTE_IDS)[number];

export const PALETTE_STORAGE_KEY = 'mindnotes_palette';
export const CUSTOM_PALETTE_STORAGE_KEY = 'mindnotes_custom_palette';
export const CUSTOM_PALETTE_CSS_KEY = 'mindnotes_custom_css';
export const CUSTOM_PALETTE_STYLE_ID = 'mindnotes-custom-palette';

export interface PaletteOption {
  id: Exclude<PalettePreference, 'custom'>;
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
    dotsLight: ['#BF5600', '#00A3E0', '#FFB84D', '#FFFFFF'],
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
  {
    id: 'ocean',
    label: 'Ocean',
    dotsLight: ['#1F5F99', '#2A8F9E', '#FFD97A', '#FFFFFF'],
    dotsDark: ['#7DB8F0', '#5CC8D6', '#FFD97A', '#131B24'],
  },
  {
    id: 'sakura',
    label: 'Sakura',
    dotsLight: ['#B03A62', '#7A9B76', '#FFD6A5', '#FFFFFF'],
    dotsDark: ['#F2A0BA', '#A5C9A0', '#F6C98C', '#21161A'],
  },
  {
    id: 'matcha',
    label: 'Matcha',
    dotsLight: ['#4A6B2F', '#8A6A3C', '#E6E08A', '#FFFFFF'],
    dotsDark: ['#A9D17E', '#D4B27A', '#E6E08A', '#181E15'],
  },
  {
    id: 'sunset',
    label: 'Sunset',
    dotsLight: ['#B5532A', '#8E3B5A', '#FFD27A', '#FFFFFF'],
    dotsDark: ['#F2A275', '#E39AB4', '#F6C877', '#201813'],
  },
  {
    id: 'mocha',
    label: 'Mocha',
    dotsLight: ['#6B4A32', '#5F7A6A', '#EBCB8B', '#FFFCF8'],
    dotsDark: ['#D9B08C', '#9DBCA9', '#E6C079', '#1D1814'],
  },
  {
    id: 'graphite',
    label: 'Graphite',
    dotsLight: ['#2B2D33', '#3F5FD0', '#FFE27A', '#FFFFFF'],
    dotsDark: ['#E4E6EB', '#8EA2FF', '#FFE27A', '#0E0F11'],
  },
];

export const PALETTE_SURFACE_COLORS: Record<
  Exclude<PalettePreference, 'custom'>,
  { light: string; dark: string }
> = {
  teal: { light: '#F7FBFA', dark: '#0f1514' },
  'ningguang-original': { light: '#FAF6EE', dark: '#131211' },
  'ningguang-orchid': { light: '#F8F4FB', dark: '#120E18' },
  'mclaren-f1': { light: '#F9F9F8', dark: '#101214' },
  'redbull-f1': { light: '#F4F6F9', dark: '#090D16' },
  'mclaren-silverstone': { light: '#F5F5F7', dark: '#0F1115' },
  ocean: { light: '#F3F8FC', dark: '#0C1218' },
  sakura: { light: '#FFF6F7', dark: '#170F12' },
  matcha: { light: '#F5F7F0', dark: '#10140E' },
  sunset: { light: '#FFF7F1', dark: '#16100C' },
  mocha: { light: '#F7F2EC', dark: '#14100D' },
  graphite: { light: '#F6F6F7', dark: '#050506' },
};

export function parsePalette(raw: string | null | undefined): PalettePreference {
  if (raw && (PALETTE_IDS as readonly string[]).includes(raw)) {
    return raw as PalettePreference;
  }
  return 'teal';
}

function parseCustomTint(raw: unknown): CustomPaletteTint {
  if (raw === 'netral' || raw === 'hangat' || raw === 'dingin' || raw === 'ikut') {
    return raw;
  }
  return DEFAULT_CUSTOM_PALETTE.tint;
}

export function readCachedCustomPalette(): CustomPaletteInput | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(CUSTOM_PALETTE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomPaletteInput> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      primary: normalizeHexColor(parsed.primary, DEFAULT_CUSTOM_PALETTE.primary),
      secondary: normalizeHexColor(parsed.secondary, DEFAULT_CUSTOM_PALETTE.secondary),
      highlight: normalizeHexColor(parsed.highlight, DEFAULT_CUSTOM_PALETTE.highlight),
      tint: parseCustomTint(parsed.tint),
    };
  } catch {
    return null;
  }
}

export function injectCustomPaletteStyle(css: string): void {
  if (typeof document === 'undefined' || !document.head) return;
  let styleEl = document.getElementById(CUSTOM_PALETTE_STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = CUSTOM_PALETTE_STYLE_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
}

export function clearCustomPaletteStyle(): void {
  if (typeof document === 'undefined') return;
  const styleEl = document.getElementById(CUSTOM_PALETTE_STYLE_ID);
  if (styleEl?.parentNode) {
    styleEl.parentNode.removeChild(styleEl);
  }
}

export function applyCustomPalette(
  input: CustomPaletteInput,
  options?: { persist?: boolean },
): CustomPaletteResult {
  const normalized: CustomPaletteInput = {
    primary: normalizeHexColor(input.primary, DEFAULT_CUSTOM_PALETTE.primary),
    secondary: normalizeHexColor(input.secondary, DEFAULT_CUSTOM_PALETTE.secondary),
    highlight: normalizeHexColor(input.highlight, DEFAULT_CUSTOM_PALETTE.highlight),
    tint: parseCustomTint(input.tint),
  };
  const seeds = buildCustomSeeds(normalized);
  const css = buildCustomCss(seeds);
  injectCustomPaletteStyle(css);

  if (options?.persist !== false) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(CUSTOM_PALETTE_STORAGE_KEY, JSON.stringify(normalized));
        window.localStorage.setItem(CUSTOM_PALETTE_CSS_KEY, css);
      }
    } catch {
      // Abaikan bila localStorage terbatas
    }
  }

  return seeds;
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
  if (palette === 'custom') {
    const cached = readCachedCustomPalette();
    applyCustomPalette(cached ?? DEFAULT_CUSTOM_PALETTE, { persist: Boolean(cached) });
  }
  document.documentElement.dataset.palette = palette;
}
