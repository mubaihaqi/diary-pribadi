import { contrastRatio } from './contrast';

export type CustomPaletteTint = 'netral' | 'hangat' | 'dingin' | 'ikut';

export interface CustomPaletteInput {
  primary: string;
  secondary: string;
  highlight: string;
  tint: CustomPaletteTint;
}

export interface PaletteSeeds {
  '--s-bg': string;
  '--s-card': string;
  '--s-card-high': string;
  '--s-primary': string;
  '--s-on-primary': string;
  '--s-text': string;
  '--s-text-2': string;
  '--s-secondary': string;
  '--s-tertiary': string;
  '--s-error': string;
  '--s-highlight': string;
  '--s-outline': string;
}

export interface CustomPaletteResult {
  light: PaletteSeeds;
  dark: PaletteSeeds;
  adjusted: boolean;
}

export const DEFAULT_CUSTOM_PALETTE: CustomPaletteInput = {
  primary: '#49B0AC',
  secondary: '#E58E8E',
  highlight: '#FFDF1C',
  tint: 'ikut',
};

interface HslColor {
  h: number;
  s: number;
  l: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function normalizeHexColor(raw: string | undefined, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toUpperCase();
  }
  return fallback.toUpperCase();
}

function hexToHsl(hex: string): HslColor {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      default:
        h = ((r - g) / d + 4) * 60;
        break;
    }
  }

  return {
    h: ((h % 360) + 360) % 360,
    s: clamp(s * 100, 0, 100),
    l: clamp(l * 100, 0, 100),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hue < 60) {
    rPrime = c;
    gPrime = x;
  } else if (hue < 120) {
    rPrime = x;
    gPrime = c;
  } else if (hue < 180) {
    gPrime = c;
    bPrime = x;
  } else if (hue < 240) {
    gPrime = x;
    bPrime = c;
  } else if (hue < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }

  const toHex = (n: number) =>
    Math.round(clamp((n + m) * 255, 0, 255))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(rPrime)}${toHex(gPrime)}${toHex(bPrime)}`;
}

function clampInputHsl(hsl: HslColor): HslColor {
  return {
    h: hsl.h,
    s: Math.max(15, hsl.s),
    l: clamp(hsl.l, 20, 80),
  };
}

function pickOnPrimary(primaryHex: string, preferLight: boolean): '#FFFFFF' | '#101114' | null {
  const whiteContrast = contrastRatio('#FFFFFF', primaryHex);
  const darkContrast = contrastRatio('#101114', primaryHex);
  const whiteOk = whiteContrast >= 4.5;
  const darkOk = darkContrast >= 4.5;

  if (whiteOk && darkOk) {
    return preferLight ? '#FFFFFF' : '#101114';
  }
  if (whiteOk) return '#FFFFFF';
  if (darkOk) return '#101114';
  return null;
}

function solveText2(
  hue: number,
  sat: number,
  initialL: number,
  bgHex: string,
  cardHex: string,
  isDark: boolean,
): string {
  let l = initialL;
  const step = isDark ? 2 : -2;
  for (let i = 0; i < 40; i++) {
    const candidate = hslToHex(hue, sat, l);
    if (contrastRatio(candidate, bgHex) >= 4.5 && contrastRatio(candidate, cardHex) >= 4.5) {
      return candidate;
    }
    l = clamp(l + step, 8, 95);
  }
  return hslToHex(hue, sat, l);
}

function solvePrimaryColor(
  baseHsl: HslColor,
  bgHex: string,
  cardHex: string,
  isDark: boolean,
): { hex: string; onPrimary: '#FFFFFF' | '#101114'; finalL: number } {
  let l = baseHsl.l;
  const step = isDark ? 2 : -2;
  let fallbackHex = hslToHex(baseHsl.h, baseHsl.s, l);

  for (let i = 0; i < 40; i++) {
    const candidate = hslToHex(baseHsl.h, baseHsl.s, l);
    fallbackHex = candidate;
    const bgOk = contrastRatio(candidate, bgHex) >= 3.0;
    const onPrimary = pickOnPrimary(candidate, !isDark);
    if (bgOk && onPrimary) {
      return { hex: candidate, onPrimary, finalL: l };
    }
    const nextL = clamp(l + step, 8, 92);
    if (nextL === l) break;
    l = nextL;
  }

  // Jaring pengaman arah berlawanan bila tepi tercapai
  let oppL = baseHsl.l;
  const oppStep = isDark ? -2 : 2;
  for (let i = 0; i < 40; i++) {
    const candidate = hslToHex(baseHsl.h, baseHsl.s, oppL);
    const bgOk = contrastRatio(candidate, bgHex) >= 3.0;
    const onPrimary = pickOnPrimary(candidate, !isDark);
    if (bgOk && onPrimary && contrastRatio(candidate, cardHex) >= 1.5) {
      return { hex: candidate, onPrimary, finalL: oppL };
    }
    const nextL = clamp(oppL + oppStep, 8, 92);
    if (nextL === oppL) break;
    oppL = nextL;
  }

  return {
    hex: fallbackHex,
    onPrimary: isDark ? '#101114' : '#FFFFFF',
    finalL: l,
  };
}

function solveAccentColor(
  baseHsl: HslColor,
  bgHex: string,
  isDark: boolean,
): { hex: string; finalL: number } {
  let l = baseHsl.l;
  const step = isDark ? 2 : -2;

  for (let i = 0; i < 40; i++) {
    const candidate = hslToHex(baseHsl.h, baseHsl.s, l);
    if (contrastRatio(candidate, bgHex) >= 3.0) {
      return { hex: candidate, finalL: l };
    }
    const nextL = clamp(l + step, 10, 92);
    if (nextL === l) break;
    l = nextL;
  }

  return { hex: hslToHex(baseHsl.h, baseHsl.s, l), finalL: l };
}

function resolveBgTone(tint: CustomPaletteTint, primaryHsl: HslColor): {
  hue: number;
  satLight: number;
  satDark: number;
} {
  switch (tint) {
    case 'netral':
      return { hue: primaryHsl.h, satLight: 4, satDark: 4 };
    case 'hangat':
      return { hue: 35, satLight: 26, satDark: 14 };
    case 'dingin':
      return { hue: 215, satLight: 24, satDark: 16 };
    default:
      return {
        hue: primaryHsl.h,
        satLight: clamp(primaryHsl.s * 0.25, 10, 26),
        satDark: clamp(primaryHsl.s * 0.2, 8, 22),
      };
  }
}

export function buildCustomSeeds(input: CustomPaletteInput): CustomPaletteResult {
  const rawPrimaryHex = normalizeHexColor(input.primary, DEFAULT_CUSTOM_PALETTE.primary);
  const rawSecondaryHex = normalizeHexColor(input.secondary, DEFAULT_CUSTOM_PALETTE.secondary);
  const rawHighlightHex = normalizeHexColor(input.highlight, DEFAULT_CUSTOM_PALETTE.highlight);

  const origPrimaryHsl = hexToHsl(rawPrimaryHex);
  const origSecondaryHsl = hexToHsl(rawSecondaryHex);
  const primaryHsl = clampInputHsl(origPrimaryHsl);
  const secondaryHsl = clampInputHsl(origSecondaryHsl);
  const highlightHsl = clampInputHsl(hexToHsl(rawHighlightHex));

  const { hue: bgHue, satLight, satDark } = resolveBgTone(input.tint, primaryHsl);

  // --- Mode Terang ---
  const lightBg = hslToHex(bgHue, satLight, 97);
  const lightCard = '#FFFFFF';
  const lightCardHigh = hslToHex(bgHue, satLight, 92);
  const lightText = hslToHex(bgHue, Math.min(18, satLight), 10);
  const lightText2 = solveText2(bgHue, Math.min(14, satLight), 38, lightBg, lightCard, false);
  const lightOutline = hslToHex(bgHue, Math.min(20, satLight), 86);
  const lightPrimary = solvePrimaryColor(primaryHsl, lightBg, lightCard, false);
  const lightSecondary = solveAccentColor(secondaryHsl, lightBg, false);
  const lightTertiary = hslToHex((primaryHsl.h + 150) % 360, clamp(primaryHsl.s, 35, 75), 38);
  const lightHighlight = hslToHex(highlightHsl.h, highlightHsl.s, highlightHsl.l);

  // --- Mode Gelap ---
  const darkBg = hslToHex(bgHue, satDark, 7);
  const darkCard = hslToHex(bgHue, satDark, 11);
  const darkCardHigh = hslToHex(bgHue, satDark, 15);
  const darkText = hslToHex(bgHue, Math.min(18, satDark), 93);
  const darkText2 = solveText2(bgHue, Math.min(14, satDark), 70, darkBg, darkCard, true);
  const darkOutline = hslToHex(bgHue, Math.min(18, satDark), 22);
  const darkPrimary = solvePrimaryColor(primaryHsl, darkBg, darkCard, true);
  const darkSecondary = solveAccentColor(secondaryHsl, darkBg, true);
  const darkTertiary = hslToHex((primaryHsl.h + 150) % 360, clamp(primaryHsl.s, 35, 75), 70);
  const darkHighlight = hslToHex(highlightHsl.h, highlightHsl.s, Math.max(highlightHsl.l, 64));

  const adjusted =
    Math.abs(lightPrimary.finalL - origPrimaryHsl.l) > 12 ||
    Math.abs(darkPrimary.finalL - origPrimaryHsl.l) > 12 ||
    Math.abs(lightSecondary.finalL - origSecondaryHsl.l) > 12 ||
    Math.abs(darkSecondary.finalL - origSecondaryHsl.l) > 12;

  return {
    light: {
      '--s-bg': lightBg,
      '--s-card': lightCard,
      '--s-card-high': lightCardHigh,
      '--s-primary': lightPrimary.hex,
      '--s-on-primary': lightPrimary.onPrimary,
      '--s-text': lightText,
      '--s-text-2': lightText2,
      '--s-secondary': lightSecondary.hex,
      '--s-tertiary': lightTertiary,
      '--s-error': '#B3261E',
      '--s-highlight': lightHighlight,
      '--s-outline': lightOutline,
    },
    dark: {
      '--s-bg': darkBg,
      '--s-card': darkCard,
      '--s-card-high': darkCardHigh,
      '--s-primary': darkPrimary.hex,
      '--s-on-primary': darkPrimary.onPrimary,
      '--s-text': darkText,
      '--s-text-2': darkText2,
      '--s-secondary': darkSecondary.hex,
      '--s-tertiary': darkTertiary,
      '--s-error': '#F28B82',
      '--s-highlight': darkHighlight,
      '--s-outline': darkOutline,
    },
    adjusted,
  };
}

export function buildCustomCss(seeds: CustomPaletteResult): string {
  const formatDecls = (s: PaletteSeeds) =>
    Object.entries(s)
      .map(([k, v]) => `${k}:${v}`)
      .join(';');

  return [
    `html:root[data-palette='custom']:not([data-theme='dark']){color-scheme:light;${formatDecls(seeds.light)}}`,
    `html:root[data-palette='custom'][data-theme='dark']{color-scheme:dark;${formatDecls(seeds.dark)}}`,
  ].join('');
}
