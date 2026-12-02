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
    'h-10 rounded-full inline-flex items-center gap-2 text-[13px] font-bold whitespace-nowrap shrink-0 transition-[background-color,color,box-shadow] duration-200';
  const idle = 'bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-card)] hover:shadow-[var(--elevation-dialog)]';
  const selectedCls = 'bg-primary text-on-primary shadow-[var(--elevation-fab)]';

  return (
    <div
      role="group"
      aria-label="Filter koleksi"
      data-testid={`${testIdPrefix}-bar`}
      className="-mx-4 px-4 tablet:mx-0 tablet:px-0 flex items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        onClick={() => onChange(null)}
        aria-pressed={value === null}
        data-testid={`${testIdPrefix}-semua`}
        className={`${chipBase} px-4 ${value === null ? selectedCls : idle}`}
      >
        Semua
      </button>

      {koleksiList.map((k) => {
        const selected = value === k.id;
        const dot = getWarnaOption(k.warna)?.dot ?? '#49b0ac';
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
              className={`${chipBase} pl-2.5 pr-4 ${selected ? selectedCls : idle}`}
            >
              <span
                className={`w-5 h-5 rounded-full shrink-0 ${selected ? 'ring-2 ring-white/80' : ''}`}
                style={{ backgroundColor: dot }}
                aria-hidden="true"
              />
              <span>{k.nama}</span>
              {counts && (
                <span className={`text-[11px] tabular-nums ${selected ? 'text-on-primary/80' : 'text-on-surface-variant'}`}>{count}</span>
              )}
            </button>
            {selected && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(k)}
                aria-label={`Ubah koleksi ${k.nama}`}
                title="Ubah koleksi"
                data-testid={`${testIdPrefix}-edit-${k.id}`}
                className="ml-1 w-10 h-10 rounded-full bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-card)] flex items-center justify-center animate-panel-pop"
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
          className={`${chipBase} px-4 ${value === FILTER_TANPA_KOLEKSI ? selectedCls : idle}`}
        >
          Tanpa koleksi
          <span className="text-[11px] tabular-nums opacity-70">{counts.get(FILTER_TANPA_KOLEKSI)}</span>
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
