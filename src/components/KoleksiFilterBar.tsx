import type { KoleksiItem } from '../db/database';
import { getWarnaOption } from '../config/warna';
import { MaterialIcon } from './MaterialIcon';

/** Nilai filter: `null` = semua, `'tanpa'` = catatan tanpa koleksi, selain itu id koleksi. */
export type KoleksiFilterValue = string | null;
export const FILTER_TANPA_KOLEKSI = 'tanpa';

interface KoleksiFilterBarProps {
  koleksiList: readonly KoleksiItem[];
  value: KoleksiFilterValue;
  onChange: (value: KoleksiFilterValue) => void;
  counts?: ReadonlyMap<string, number>;
  onCreate?: () => void;
  /** Tombol ubah muncul di samping chip aktif (juga klik kanan) untuk mengelola koleksi. */
  onEdit?: (koleksi: KoleksiItem) => void;
  testIdPrefix?: string;
}

/** Deretan chip bulat koleksi yang bisa digulir horizontal. */
export function KoleksiFilterBar({
  koleksiList,
  value,
  onChange,
  counts,
  onCreate,
  onEdit,
  testIdPrefix = 'koleksi-filter',
}: KoleksiFilterBarProps) {
  const chipBase =
    'h-10 px-4 rounded-full inline-flex items-center gap-2 m3-label-large font-bold whitespace-nowrap shrink-0 backdrop-blur-md transition-[background-color,border-color,color,box-shadow] duration-200';
  const idleCls = 'text-on-surface-variant hover:text-on-surface shadow-[var(--elevation-card)]';
  const activeCls = 'text-on-surface shadow-[var(--elevation-card)]';
  const idleStyle = {
    backgroundColor: 'var(--glass-bg)',
    border: '1px solid var(--md-outline)',
  };

  return (
    <div
      role="group"
      aria-label="Filter koleksi"
      data-testid={`${testIdPrefix}-bar`}
      className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        onClick={() => onChange(null)}
        aria-pressed={value === null}
        data-testid={`${testIdPrefix}-semua`}
        style={
          value === null
            ? {
                backgroundColor: 'var(--glass-card-bg)',
                border: '2px solid var(--md-primary)',
              }
            : idleStyle
        }
        className={`${chipBase} ${value === null ? activeCls : idleCls}`}
      >
        Semua
      </button>

      {koleksiList.map((k) => {
        const selected = value === k.id;
        const borderColor = getWarnaOption(k.warna)?.dot ?? 'var(--md-primary)';
        const count = counts?.get(k.id) ?? 0;
        return (
          <span key={k.id} className="inline-flex shrink-0">
            <button
              type="button"
              onClick={() => onChange(selected ? null : k.id)}
              onContextMenu={(e) => {
                if (!onEdit) return;
                e.preventDefault();
                onEdit(k);
              }}
              aria-pressed={selected}
              data-testid={`${testIdPrefix}-${k.id}`}
              style={
                selected
                  ? {
                      backgroundColor: 'var(--glass-card-bg)',
                      border: `2px solid ${borderColor}`,
                    }
                  : idleStyle
              }
              className={`${chipBase} ${selected ? activeCls : idleCls}`}
            >
              <span>{k.nama}</span>
              {counts && (
                <span
                  className={`text-[11px] tabular-nums ${
                    selected ? 'text-on-surface/80' : 'text-on-surface-variant'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
            {selected && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(k)}
                aria-label={`Ubah koleksi ${k.nama}`}
                title="Ubah koleksi"
                data-testid={`${testIdPrefix}-edit-${k.id}`}
                style={{
                  backgroundColor: 'var(--glass-card-bg)',
                  border: '1px solid var(--md-outline)',
                }}
                className="ml-1.5 w-10 h-10 rounded-full backdrop-blur-md text-on-surface shadow-[var(--elevation-card)] flex items-center justify-center animate-panel-pop hover:text-primary transition-colors"
              >
                <MaterialIcon name="edit" className="text-[17px]" />
              </button>
            )}
          </span>
        );
      })}

      {counts && (counts.get(FILTER_TANPA_KOLEKSI) ?? 0) > 0 && (
        <button
          type="button"
          onClick={() => onChange(value === FILTER_TANPA_KOLEKSI ? null : FILTER_TANPA_KOLEKSI)}
          aria-pressed={value === FILTER_TANPA_KOLEKSI}
          data-testid={`${testIdPrefix}-tanpa`}
          style={
            value === FILTER_TANPA_KOLEKSI
              ? {
                  backgroundColor: 'var(--glass-card-bg)',
                  border: '2px solid var(--md-primary)',
                }
              : idleStyle
          }
          className={`${chipBase} ${value === FILTER_TANPA_KOLEKSI ? activeCls : idleCls}`}
        >
          <span>Tanpa koleksi</span>
          <span className="text-[11px] tabular-nums opacity-75">
            {counts.get(FILTER_TANPA_KOLEKSI)}
          </span>
        </button>
      )}

      {onCreate && (
        <button
          type="button"
          onClick={onCreate}
          aria-label="Buat koleksi baru"
          title="Buat koleksi baru"
          data-testid={`${testIdPrefix}-create-button`}
          className="w-10 h-10 rounded-full bg-[var(--accent-mint)] text-primary flex items-center justify-center shrink-0 hover:bg-primary hover:text-on-primary transition-colors"
        >
          <MaterialIcon name="add" className="text-[20px]" />
        </button>
      )}
    </div>
  );
}
