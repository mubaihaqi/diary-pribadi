import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore, type FilterKategori } from '../stores/useAppStore';
import { filterNotes } from '../utils/catatanHelpers';
import { CatatanCard } from './CatatanCard';
import { KATEGORI_META } from './KategoriChip';
import { MaterialIcon } from './MaterialIcon';

const FILTER_OPTIONS: readonly FilterKategori[] = ['Semua', 'Lihat', 'Dengar', 'Tulis', 'Makan'];

export function SearchView() {
  const catatanList = useAppStore((s) => s.catatanList);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const openExistingCatatan = useAppStore((s) => s.openExistingCatatan);

  const [query, setQuery] = useState('');
  const [kategori, setKategori] = useState<FilterKategori>('Semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showDateFilter, setShowDateFilter] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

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
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col">
      {/* Kolom pil pencarian tinggi 56px sesuai DESAIN.md */}
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant/40 px-4 py-3 space-y-3">
        <div className="max-w-[1040px] mx-auto space-y-3">
          <div className="h-14 rounded-full bg-surface-container-high px-2 flex items-center gap-1">
            <button
              type="button"
              onClick={closeSubScreen}
              aria-label="Kembali"
              className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface-variant m3-state shrink-0"
            >
              <MaterialIcon name="arrow_back" />
            </button>

            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul atau isi catatan…"
              aria-label="Kata kunci pencarian catatan"
              className="flex-1 min-w-0 bg-transparent text-on-surface placeholder:text-on-surface-variant m3-body-large focus:outline-none"
            />

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Hapus kata pencarian"
                className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface-variant m3-state shrink-0"
              >
                <MaterialIcon name="close" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDateFilter((prev) => !prev)}
              aria-label="Filter rentang tanggal"
              aria-pressed={showDateFilter || Boolean(dateFrom || dateTo)}
              className={`w-12 h-12 rounded-full flex items-center justify-center m3-state shrink-0 ${
                showDateFilter || dateFrom || dateTo
                  ? 'text-primary'
                  : 'text-on-surface-variant'
              }`}
            >
              <MaterialIcon name="date_range" />
            </button>
          </div>

          {/* Filter chip kategori */}
          <div
            className="flex flex-wrap items-center gap-2"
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
                      ? { backgroundColor: meta.bgVar, color: meta.colorVar }
                      : undefined
                  }
                  className={`h-8 min-w-[48px] px-3 rounded-sm inline-flex items-center gap-1.5 shrink-0 m3-label-medium m3-state ${
                    selected
                      ? 'bg-secondary-container text-on-secondary-container'
                      : item === 'Semua'
                        ? 'bg-surface-container-high text-on-surface-variant border border-outline-variant'
                        : ''
                  }`}
                >
                  {selected ? (
                    <MaterialIcon name="check" className="text-[18px]" />
                  ) : meta ? (
                    <MaterialIcon name={meta.icon} className="text-[18px]" />
                  ) : null}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>

          {/* Filter rentang tanggal */}
          {showDateFilter && (
            <div className="rounded-md bg-surface-container p-3 flex flex-wrap items-end gap-3">
              <label className="flex-1 min-w-[140px] space-y-1">
                <span className="block m3-label-medium text-on-surface-variant">Dari tanggal</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full h-11 px-3 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant m3-body-medium"
                />
              </label>

              <label className="flex-1 min-w-[140px] space-y-1">
                <span className="block m3-label-medium text-on-surface-variant">Sampai tanggal</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full h-11 px-3 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant m3-body-medium"
                />
              </label>

              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                  className="h-11 px-4 rounded-full bg-surface-container-high text-primary m3-label-large m3-state"
                >
                  Reset tanggal
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 tablet:px-6 py-5 space-y-4">
        <div className="flex items-center justify-between">
          <p className="m3-body-medium text-on-surface-variant">
            {hasActiveFilter
              ? `Ditemukan ${results.length} catatan`
              : `Total ${results.length} catatan tersimpan`}
          </p>
        </div>

        {results.length === 0 ? (
          <div className="rounded-lg bg-surface-container-low border border-outline-variant/40 px-6 py-12 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-xl bg-surface-container-high text-on-surface-variant flex items-center justify-center">
              <MaterialIcon name="search_off" className="text-[28px]" />
            </div>
            <p className="m3-title-medium text-on-surface">Tidak ada catatan yang cocok</p>
            <p className="m3-body-medium text-on-surface-variant">
              Coba kata kunci lain atau ubah filter kategori dan rentang tanggal.
            </p>
          </div>
        ) : (
          <div
            className={
              results.length === 1
                ? 'w-full grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-3'
                : 'w-full columns-2 tablet:columns-3 desktop:columns-4 gap-3'
            }
          >
            {results.map((note) => (
              <CatatanCard
                key={note.id}
                catatan={note}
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
