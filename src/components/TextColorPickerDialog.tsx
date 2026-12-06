import { useEffect, useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface TextColorPickerDialogProps {
  open: boolean;
  mode: 'text' | 'highlight';
  activeColor: string | null;
  onSelectColor: (color: string | null) => void;
  onClose: () => void;
}

const RECENT_COLORS_KEY = 'mindnotes_recent_editor_colors';
const MAX_RECENT_COLORS = 7;

/** Matriks palet warna terstruktur (dari pastel terang ke pekat) mengikuti referensi visual. */
const COLOR_MATRIX: ReadonlyArray<ReadonlyArray<string>> = [
  ['#d8f3fc', '#d5e2ff', '#e1d7ff', '#f3d4ff', '#ffd6e7', '#ffd9d4', '#ffe7cc', '#fff6cc', '#e1f0d8'],
  ['#a3e2fa', '#a5c2ff', '#beabff', '#e5a3ff', '#ffa6cc', '#ffada3', '#ffcc94', '#ffeb94', '#c2e0b0'],
  ['#61ccf5', '#6b9aff', '#9577ff', '#d46bff', '#f56ca6', '#f2796b', '#f2aa63', '#f5d867', '#9aab63'],
  ['#24a9df', '#3b6df2', '#6b42ef', '#a938eb', '#d9387b', '#dc4638', '#e0822d', '#d9ad26', '#728c38'],
  ['#16739c', '#2447b0', '#4826b0', '#751ea8', '#9c1e53', '#9c281e', '#9c5616', '#967612', '#4c6120'],
  ['#0d425c', '#152a6b', '#2c166e', '#471069', '#5c0f30', '#5c140e', '#5e320a', '#594408', '#2d3b10'],
];

const GRAYSCALE_ROW: ReadonlyArray<string> = [
  '#ffffff',
  '#e5e7eb',
  '#cbd5e1',
  '#94a3b8',
  '#64748b',
  '#475569',
  '#334155',
  '#1e293b',
  '#111827',
];

function readRecentColors(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(RECENT_COLORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((c) => typeof c === 'string') : [];
  } catch {
    return [];
  }
}

function pushRecentColor(color: string): string[] {
  const prev = readRecentColors().filter((c) => c.toLowerCase() !== color.toLowerCase());
  const next = [color, ...prev].slice(0, MAX_RECENT_COLORS);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(next));
    }
  } catch {
    // Abaikan bila localStorage penuh
  }
  return next;
}

export function TextColorPickerDialog({
  open,
  mode,
  activeColor,
  onSelectColor,
  onClose,
}: TextColorPickerDialogProps) {
  const [recentColors, setRecentColors] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setRecentColors(readRecentColors());
    }
  }, [open]);

  if (!open) return null;

  const handlePick = (color: string | null) => {
    if (color) {
      setRecentColors(pushRecentColor(color));
    }
    onSelectColor(color);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/35 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-color-picker-title"
      data-testid="editor-color-picker-modal"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop w-full max-w-[332px] rounded-[28px] bg-[var(--sketch-paper)] text-on-surface p-5 shadow-[var(--elevation-dialog)] space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="editor-color-picker-title" className="text-[17px] font-extrabold text-on-surface">
            {mode === 'highlight' ? 'Warna Sorotan' : 'Warna Teks'}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handlePick(null)}
              title={mode === 'highlight' ? 'Hapus sorotan' : 'Reset ke warna default'}
              className="h-8 px-2.5 rounded-full bg-[var(--sketch-soft)] text-[11px] font-bold text-on-surface-variant hover:text-on-surface"
            >
              Default
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pemilih warna"
              className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-[var(--sketch-soft)]"
            >
              <MaterialIcon name="close" className="text-[18px]" />
            </button>
          </div>
        </div>

        {/* Matriks warna terstruktur */}
        <div className="rounded-2xl overflow-hidden border border-[var(--md-outline-variant)]">
          <div className="grid grid-cols-9">
            {COLOR_MATRIX.flat().map((hex) => {
              const selected = activeColor?.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => handlePick(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  aria-pressed={selected}
                  style={{ backgroundColor: hex }}
                  className={`h-8 w-full transition-transform focus:outline-none ${
                    selected ? 'ring-2 ring-inset ring-white shadow-sm scale-105 z-10' : 'hover:opacity-90'
                  }`}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-9 border-t border-[var(--md-outline-variant)]">
            {GRAYSCALE_ROW.map((hex) => {
              const selected = activeColor?.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => handlePick(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  aria-pressed={selected}
                  style={{ backgroundColor: hex }}
                  className={`h-7 w-full transition-transform focus:outline-none ${
                    selected ? 'ring-2 ring-inset ring-primary z-10' : 'hover:opacity-90'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Baru Digunakan */}
        <div className="space-y-2">
          <p className="text-[12px] font-bold text-on-surface-variant">Baru Digunakan</p>
          {recentColors.length === 0 ? (
            <p className="text-[11px] text-on-surface-variant/75">
              Belum ada warna kustom yang dipilih.
            </p>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              {recentColors.map((hex) => {
                const selected = activeColor?.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => handlePick(hex)}
                    aria-label={`Gunakan ulang warna ${hex}`}
                    style={{ backgroundColor: hex }}
                    className={`w-7 h-7 rounded-full border border-[var(--md-outline-variant)] transition-transform ${
                      selected ? 'ring-2 ring-primary ring-offset-1 scale-110' : 'hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
