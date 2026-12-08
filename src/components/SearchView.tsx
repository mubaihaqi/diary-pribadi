import { useEffect, useMemo, useRef, useState } from 'react';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore, type FilterKategori } from '../stores/useAppStore';
import { filterNotes } from '../utils/catatanHelpers';
import { CatatanCard } from './CatatanCard';
import { KATEGORI_META } from './KategoriChip';
import { MaterialIcon } from './MaterialIcon';
import { SketchDoodle } from './SketchDoodle';
import { KATEGORI_AKTIF } from '../config/fitur';

const FILTER_OPTIONS: readonly FilterKategori[] = ['Semua', 'Lihat', 'Dengar', 'Tulis', 'Makan'];

export function SearchView({ variant = 'page' }: { variant?: 'page' | 'pane' } = {}) {
  const isPane = variant === 'pane';
  const catatanList = useAppStore((s) => s.catatanList);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const openExistingCatatan = useAppStore((s) => s.openExistingCatatan);

  const [query, setQuery] = useState('');
  const [kategori, setKategori] = useState<FilterKategori>('Semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showDateFilter, setShowDateFilter] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const { viewportHeight, keyboardHeight, isKeyboardOpen } = useVisualViewport();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(
    () =>
      filterNotes(catatanList, {
        query,
        kategori,
        dateFrom,
        dateTo,
      }),
    [catatanList, query, kategori, dateFrom, dateTo]
  );

  const hasActiveFilter =
    query.trim().length > 0 || kategori !== 'Semua' || dateFrom !== '' || dateTo !== '';

  return (
    <div
      className={
        isPane
          ? 'h-full w-full overflow-x-clip text-on-surface flex flex-col overflow-hidden'
          : 'sketch-page min-h-dvh w-full max-w-full overflow-x-clip text-on-surface flex flex-col'
      }
    >
      {/* Kolom pil pencarian putih bersih dengan soft shadow */}
      <header
        style={
          !isPane && isKeyboardOpen
            ? { maxHeight: Math.max(120, Math.round(viewportHeight * 0.52)) }
            : undefined
        }
        className={
          isPane
            ? 'sticky top-0 z-10 w-full px-3.5 pt-3.5 pb-3 border-b border-[var(--md-outline-variant)]/70 space-y-2.5 shrink-0'
            : 'glass !border-x-0 !border-t-0 sticky top-0 z-20 w-full px-4 py-3 space-y-3 overflow-y-auto overscroll-contain'
        }
      >
        <div className={isPane ? 'w-full space-y-2.5' : 'w-full max-w-[1040px] mx-auto space-y-3'}>
          {isPane && (
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-extrabold text-on-surface">Pencarian</h2>
              <button
                type="button"
                onClick={closeSubScreen}
                aria-label="Tutup pencarian"
                data-testid="search-back-button"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] shrink-0 active:scale-95 transition-all"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            {!isPane && (
              <button
                type="button"
                onClick={closeSubScreen}
                aria-label="Kembali"
                data-testid="search-back-button"
                className="w-12 h-12 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] flex items-center justify-center text-on-surface shrink-0 active:scale-95 transition-transform"
              >
                <MaterialIcon name="arrow_back" />
              </button>
            )}

            <div
              className={`${
                isPane ? 'h-11' : 'h-12'
              } flex-1 min-w-0 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] pl-4 pr-1 flex items-center gap-2`}
            >
            <MaterialIcon name="search" className="text-[20px] text-on-surface-variant shrink-0" />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              placeholder="Cari judul atau isi catatan…"
              aria-label="Kata kunci pencarian catatan"
              data-testid="search-input"
              className="flex-1 min-w-0 bg-transparent text-on-surface placeholder:text-on-surface-variant text-[15px] font-semibold focus:outline-none"
            />

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Hapus kata pencarian"
                data-testid="search-clear-button"
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-[var(--sketch-soft)] shrink-0"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            )}
            </div>

            <button
              type="button"
              onClick={() => setShowDateFilter((prev) => !prev)}
              aria-label="Filter rentang tanggal"
              aria-pressed={showDateFilter || Boolean(dateFrom || dateTo)}
              data-testid="search-date-filter-button"
              className={`${
                isPane ? 'w-11 h-11' : 'w-12 h-12'
              } rounded-full flex items-center justify-center shrink-0 shadow-[var(--elevation-card)] transition-colors ${
                showDateFilter || dateFrom || dateTo
                  ? 'bg-primary text-on-primary'
                  : 'bg-[var(--sketch-paper)] text-on-surface'
              }`}
            >
              <MaterialIcon name="date_range" />
            </button>
          </div>

          {/* Filter chip kategori (disembunyikan sementara lewat KATEGORI_AKTIF) */}
          {KATEGORI_AKTIF && (
          <div
            className="flex flex-wrap items-center gap-2 w-full"
            role="group"
            aria-label="Filter kategori pencarian"
          >
            {FILTER_OPTIONS.map((item) => {
              const selected = kategori === item;
              const meta = item === 'Semua' ? null : KATEGORI_META[item];
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setKategori(item)}
                  aria-pressed={selected}
                  style={
                    !selected && meta
                      ? {
                          backgroundColor: meta.bgVar,
                          color: meta.colorVar,
                          borderColor: meta.borderVar,
                        }
                      : undefined
                  }
                  className={`h-9 min-w-[48px] px-4 rounded-full border inline-flex items-center gap-1.5 shrink-0 m3-label-medium m3-state ${
                    selected
                      ? 'bg-primary text-on-primary border-transparent shadow-sm'
                      : item === 'Semua'
                        ? 'bg-[var(--sketch-paper)] text-on-surface-variant shadow-[var(--elevation-card)]'
                        : ''
                  }`}
                >
                  {selected ? (
                    <MaterialIcon name="check" className="text-[17px]" />
                  ) : meta ? (
                    <MaterialIcon name={meta.icon} className="text-[17px]" />
                  ) : null}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>
          )}

          {/* Filter rentang tanggal */}
          {showDateFilter && (
            <div className="soft-card animate-panel-pop bg-[var(--sketch-paper)] p-4 flex flex-wrap items-end gap-3">
              <label className="flex-1 min-w-[140px] space-y-1">
                <span className="block m3-label-medium text-on-surface-variant">Dari tanggal</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  data-testid="search-date-from-input"
                  className="w-full h-11 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface m3-body-medium focus:outline-none"
                />
              </label>

              <label className="flex-1 min-w-[140px] space-y-1">
                <span className="block m3-label-medium text-on-surface-variant">Sampai tanggal</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  data-testid="search-date-to-input"
                  className="w-full h-11 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface m3-body-medium focus:outline-none"
                />
              </label>

              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                  data-testid="search-reset-date-button"
                  className="h-11 px-4 rounded-full bg-[var(--accent-yellow)] text-[#1e1e1e] text-[13px] font-bold"
                >
                  Reset tanggal
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <main
        style={isPane ? undefined : { paddingBottom: Math.max(24, keyboardHeight + 16) }}
        className={
          isPane
            ? 'flex-1 w-full overflow-y-auto overscroll-contain p-3.5 space-y-3 pb-6'
            : 'flex-1 w-full max-w-[1040px] mx-auto px-4 tablet:px-6 py-5 space-y-4 pb-safe'
        }
      >
        <div className="flex items-center justify-between">
          <p className="m3-body-medium text-on-surface-variant">
            {hasActiveFilter
              ? `Ditemukan ${results.length} catatan`
              : `Total ${results.length} catatan tersimpan`}
          </p>
        </div>

        {results.length === 0 ? (
          <div
            data-testid="search-empty-state"
            className={`soft-card bg-[var(--sketch-paper)] text-center space-y-3 ${
              isPane ? 'px-4 py-10' : 'px-6 py-12'
            }`}
          >
            <SketchDoodle variant="pencarian" className="w-48 h-36 mx-auto animate-sketch-wiggle" />
            <p className="m3-title-medium text-on-surface">Tidak ada catatan yang cocok</p>
            <p className="m3-body-medium text-on-surface-variant">
              {KATEGORI_AKTIF ? "Coba kata kunci lain atau ubah filter kategori dan rentang tanggal." : "Coba kata kunci lain atau ubah rentang tanggal."}
            </p>
          </div>
        ) : (
          <div
            className={
              isPane
                ? 'w-full flex flex-col gap-2.5'
                : results.length === 1
                  ? 'w-full grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-3'
                  : 'w-full columns-2 tablet:columns-3 desktop:columns-4 gap-3.5'
            }
          >
            {results.map((note) => (
              <CatatanCard
                key={note.id}
                catatan={note}
                layout={isPane ? 'list' : 'grid'}
                onOpen={(item) => openExistingCatatan(item.id)}
                highlightQuery={query}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
