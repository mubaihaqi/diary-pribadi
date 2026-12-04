export type UiScalePreference = 'compact' | 'standar' | 'besar';

export const UI_SCALE_STORAGE_KEY = 'mindnotes_ui_scale';

export interface UiScaleOption {
  id: UiScalePreference;
  label: string;
  description: string;
  icon: string;
}

export const UI_SCALE_OPTIONS: ReadonlyArray<UiScaleOption> = [
  {
    id: 'compact',
    label: 'Kecil',
    description: 'Ringkas & muat lebih banyak catatan',
    icon: 'compress',
  },
  {
    id: 'standar',
    label: 'Standar',
    description: 'Seimbang & proporsional',
    icon: 'tune',
  },
  {
    id: 'besar',
    label: 'Besar',
    description: 'Teks lebih lega & mudah dibaca',
    icon: 'format_size',
  },
];

export function parseUiScale(raw: string | null | undefined): UiScalePreference {
  if (raw === 'compact' || raw === 'standar' || raw === 'besar') {
    return raw;
  }
  return 'standar';
}

export function getUiScaleOption(scale: UiScalePreference): UiScaleOption {
  return UI_SCALE_OPTIONS.find((item) => item.id === scale) ?? UI_SCALE_OPTIONS[1];
}

export function readCachedUiScale(): UiScalePreference {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'standar';
    return parseUiScale(window.localStorage.getItem(UI_SCALE_STORAGE_KEY));
  } catch {
    return 'standar';
  }
}

export function writeCachedUiScale(scale: UiScalePreference): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(UI_SCALE_STORAGE_KEY, scale);
  } catch {
    // Abaikan bila localStorage terbatas
  }
}

export function applyUiScaleToDocument(scale: UiScalePreference): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-ui-scale', scale);
}
