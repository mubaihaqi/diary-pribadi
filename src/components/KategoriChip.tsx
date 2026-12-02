import type { KategoriCatatan } from '../db/database';
import { MaterialIcon } from './MaterialIcon';

export const KATEGORI_META: Record<
  KategoriCatatan,
  { icon: string; colorVar: string; bgVar: string; borderVar: string }
> = {
  Lihat: {
    icon: 'visibility',
    colorVar: 'var(--md-cat-lihat)',
    bgVar: 'var(--md-cat-lihat-bg)',
    borderVar: 'var(--md-cat-lihat-border)',
  },
  Dengar: {
    icon: 'hearing',
    colorVar: 'var(--md-cat-dengar)',
    bgVar: 'var(--md-cat-dengar-bg)',
    borderVar: 'var(--md-cat-dengar-border)',
  },
  Tulis: {
    icon: 'edit',
    colorVar: 'var(--md-cat-tulis)',
    bgVar: 'var(--md-cat-tulis-bg)',
    borderVar: 'var(--md-cat-tulis-border)',
  },
  Makan: {
    icon: 'restaurant',
    colorVar: 'var(--md-cat-makan)',
    bgVar: 'var(--md-cat-makan-bg)',
    borderVar: 'var(--md-cat-makan-border)',
  },
};

export const ALL_KATEGORI: readonly KategoriCatatan[] = ['Lihat', 'Dengar', 'Tulis', 'Makan'];

interface KategoriChipProps {
  kategori: KategoriCatatan;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md';
}

export function KategoriChip({
  kategori,
  selected = false,
  onClick,
  size = 'sm',
}: KategoriChipProps) {
  const meta = KATEGORI_META[kategori];
  const style = selected
    ? undefined
    : {
        backgroundColor: meta.bgVar,
        color: meta.colorVar,
        borderColor: meta.borderVar,
      };

  const baseClass =
    size === 'md'
      ? 'h-9 min-w-[48px] px-3.5 rounded-full border inline-flex items-center gap-1.5 m3-label-medium whitespace-nowrap'
      : 'h-7 px-2.5 rounded-full border inline-flex items-center gap-1 m3-label-medium whitespace-nowrap';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        data-testid={`kategori-chip-${kategori.toLowerCase()}${selected ? '-selected' : ''}`}
        style={style}
        className={`${baseClass} shadow-[var(--elevation-card)] transition-transform m3-state ${
          selected ? 'bg-primary text-on-primary' : ''
        }`}
      >
        <MaterialIcon
          name={selected ? 'check' : meta.icon}
          className={size === 'md' ? 'text-[18px]' : 'text-[15px]'}
        />
        <span>{kategori}</span>
      </button>
    );
  }

  return (
    <span data-testid={`kategori-badge-${kategori.toLowerCase()}`} style={style} className={`${baseClass} shadow-[var(--elevation-card)]`}>
      <MaterialIcon name={meta.icon} className="text-[15px]" />
      <span>{kategori}</span>
    </span>
  );
}
