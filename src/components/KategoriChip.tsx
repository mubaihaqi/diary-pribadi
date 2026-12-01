import type { KategoriCatatan } from '../db/database';
import { MaterialIcon } from './MaterialIcon';

export const KATEGORI_META: Record<
  KategoriCatatan,
  { icon: string; colorVar: string; bgVar: string }
> = {
  Lihat: {
    icon: 'visibility',
    colorVar: 'var(--md-cat-lihat)',
    bgVar: 'var(--md-cat-lihat-bg)',
  },
  Dengar: {
    icon: 'hearing',
    colorVar: 'var(--md-cat-dengar)',
    bgVar: 'var(--md-cat-dengar-bg)',
  },
  Tulis: {
    icon: 'edit',
    colorVar: 'var(--md-cat-tulis)',
    bgVar: 'var(--md-cat-tulis-bg)',
  },
  Makan: {
    icon: 'restaurant',
    colorVar: 'var(--md-cat-makan)',
    bgVar: 'var(--md-cat-makan-bg)',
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
      };

  const baseClass =
    size === 'md'
      ? 'h-8 min-w-[48px] px-3 rounded-sm inline-flex items-center gap-1.5 m3-label-medium'
      : 'h-7 px-2.5 rounded-sm inline-flex items-center gap-1 m3-label-medium';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        style={style}
        className={`${baseClass} transition-colors m3-state ${
          selected ? 'bg-secondary-container text-on-secondary-container' : ''
        }`}
      >
        <MaterialIcon
          name={selected ? 'check' : meta.icon}
          className={size === 'md' ? 'text-[18px]' : 'text-[16px]'}
        />
        <span>{kategori}</span>
      </button>
    );
  }

  return (
    <span style={style} className={baseClass}>
      <MaterialIcon name={meta.icon} className="text-[16px]" />
      <span>{kategori}</span>
    </span>
  );
}
