import { useMemo, useState } from 'react';
import { pilihKutipanAcak } from '../data/kutipan';
import {
  useAppStore,
  type FilterKategori,
  type ModeTampilanBeranda,
} from '../stores/useAppStore';
import { dapatkanSapaan, formatTanggalLengkap } from '../utils/tanggal';
import { MaterialIcon } from '../components/MaterialIcon';

const KATEGORI_LIST: ReadonlyArray<{
  id: FilterKategori;
  icon?: string;
  colorVar?: string;
  bgVar?: string;
}> = [
  { id: 'Semua' },
  { id: 'Lihat', icon: 'visibility', colorVar: 'var(--md-cat-lihat)', bgVar: 'var(--md-cat-lihat-bg)' },
  { id: 'Dengar', icon: 'hearing', colorVar: 'var(--md-cat-dengar)', bgVar: 'var(--md-cat-dengar-bg)' },
  { id: 'Tulis', icon: 'edit', colorVar: 'var(--md-cat-tulis)', bgVar: 'var(--md-cat-tulis-bg)' },
  { id: 'Makan', icon: 'restaurant', colorVar: 'var(--md-cat-makan)', bgVar: 'var(--md-cat-makan-bg)' },
];

const SEGMEN_TAMPILAN: ReadonlyArray<{ id: ModeTampilanBeranda; label: string; icon: string }> = [
  { id: 'grid', label: 'Grid', icon: 'grid_view' },
  { id: 'kalender', label: 'Kalender', icon: 'calendar_month' },
];

export function BerandaPage() {
  const filterKategori = useAppStore((s) => s.filterKategori);
  const setFilterKategori = useAppStore((s) => s.setFilterKategori);
  const modeTampilan = useAppStore((s) => s.modeTampilan);
  const setModeTampilan = useAppStore((s) => s.setModeTampilan);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [kutipan, setKutipan] = useState(() => pilihKutipanAcak());

  const sekarang = useMemo(() => new Date(), []);
  const sapaan = dapatkanSapaan(sekarang);
  const tanggalLabel = formatTanggalLengkap(sekarang);

  const handleGantiKutipan = () => {
    setKutipan((prev) => pilihKutipanAcak(prev.id));
  };

  const handleBuatCatatan = () => {
    showSnackbar('Editor catatan akan hadir pada Tahap 2.');
  };

  return (
    <div className="space-y-5">
      {/* Header sapaan, tanggal & avatar profil */}
      <section className="flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="m3-headline-small text-on-surface">{sapaan}</h2>
          <p className="m3-body-medium text-on-surface-variant capitalize">{tanggalLabel}</p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('profil')}
          aria-label="Buka halaman Profil"
          className="w-12 h-12 rounded-full bg-surface-container-high border border-outline-variant text-primary flex items-center justify-center shrink-0 m3-state"
        >
          <MaterialIcon name="person" />
        </button>
      </section>

      {/* Kartu Kata Motivasi (primaryContainer + serif miring) */}
      <section
        aria-label="Kata motivasi hari ini"
        className="rounded-lg bg-primary-container text-on-primary-container p-4 flex items-start justify-between gap-3"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 m3-label-medium opacity-90">
            <MaterialIcon name="auto_awesome" className="text-[16px]" />
            <span>Kata motivasi</span>
          </div>
          <p className="font-serif italic text-[16px] leading-[24px]">
            “{kutipan.teks}”
          </p>
        </div>

        <button
          type="button"
          onClick={handleGantiKutipan}
          aria-label="Acak kutipan motivasi lain"
          title="Ganti kutipan"
          className="w-12 h-12 -mr-2 -mt-1 rounded-full flex items-center justify-center shrink-0 m3-state"
        >
          <MaterialIcon name="refresh" />
        </button>
      </section>

      {/* Filter chip kategori & Segmented button Grid/Kalender */}
      <section className="flex flex-col tablet:flex-row tablet:items-center tablet:justify-between gap-3">
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
          role="group"
          aria-label="Filter kategori catatan"
        >
          {KATEGORI_LIST.map((kat) => {
            const selected = filterKategori === kat.id;
            return (
              <button
                key={kat.id}
                type="button"
                onClick={() => setFilterKategori(kat.id)}
                aria-pressed={selected}
                style={
                  !selected && kat.bgVar && kat.colorVar
                    ? { backgroundColor: kat.bgVar, color: kat.colorVar }
                    : undefined
                }
                className={`h-8 min-w-[48px] px-3 rounded-sm inline-flex items-center gap-1.5 shrink-0 m3-label-medium transition-colors m3-state ${
                  selected
                    ? 'bg-secondary-container text-on-secondary-container'
                    : kat.id === 'Semua'
                      ? 'bg-surface-container-high text-on-surface-variant border border-outline-variant'
                      : 'border border-transparent'
                }`}
              >
                {selected ? (
                  <MaterialIcon name="check" className="text-[18px]" />
                ) : kat.icon ? (
                  <MaterialIcon name={kat.icon} className="text-[18px]" />
                ) : null}
                <span>{kat.id}</span>
              </button>
            );
          })}
        </div>

        {/* Segmented button Grid / Kalender */}
        <div
          role="group"
          aria-label="Mode tampilan daftar catatan"
          className="inline-flex h-10 rounded-full border border-outline overflow-hidden self-start shrink-0"
        >
          {SEGMEN_TAMPILAN.map((segmen, idx) => {
            const active = modeTampilan === segmen.id;
            return (
              <button
                key={segmen.id}
                type="button"
                onClick={() => setModeTampilan(segmen.id)}
                aria-pressed={active}
                className={`px-4 h-full inline-flex items-center gap-1.5 m3-label-large transition-colors m3-state ${
                  idx > 0 ? 'border-l border-outline' : ''
                } ${
                  active
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-transparent text-on-surface'
                }`}
              >
                <MaterialIcon
                  name={active ? 'check' : segmen.icon}
                  className="text-[18px]"
                />
                <span>{segmen.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tampilan kosong ramah sesuai DESAIN.md */}
      <section className="rounded-lg bg-surface-container-low border border-outline-variant/50 px-6 py-12 flex flex-col items-center text-center gap-4">
        <div className="w-16 h-16 rounded-xl bg-surface-container-high text-primary flex items-center justify-center">
          <MaterialIcon
            name={modeTampilan === 'grid' ? 'edit_note' : 'calendar_month'}
            className="text-[32px]"
          />
        </div>

        <div className="max-w-sm space-y-1.5">
          <h3 className="m3-title-medium text-on-surface">
            {modeTampilan === 'grid'
              ? 'Mulai catatan pertamamu'
              : 'Tampilan kalender siap digunakan'}
          </h3>
          <p className="m3-body-medium text-on-surface-variant">
            {modeTampilan === 'grid'
              ? filterKategori === 'Semua'
                ? 'Fondasi aplikasimu sudah aktif. Fitur menulis dan menyimpan catatan hadir di Tahap 2.'
                : `Belum ada catatan di kategori ${filterKategori}. Fitur catatan hadir di Tahap 2.`
              : 'Kalender bulanan dan daftar catatan per tanggal akan aktif pada Tahap 2.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleBuatCatatan}
          className="h-12 px-6 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 m3-state"
        >
          <MaterialIcon name="add" className="text-[20px]" />
          <span>Buat catatan</span>
        </button>
      </section>
    </div>
  );
}
