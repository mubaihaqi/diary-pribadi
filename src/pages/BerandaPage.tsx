import { useMemo, useState } from 'react';
import { CatatanCard } from '../components/CatatanCard';
import { KalenderBulanan } from '../components/KalenderBulanan';
import { KATEGORI_META } from '../components/KategoriChip';
import { MaterialIcon } from '../components/MaterialIcon';
import { pilihKutipanAcak } from '../data/kutipan';
import {
  useAppStore,
  type FilterKategori,
  type ModeTampilanBeranda,
} from '../stores/useAppStore';
import { filterNotes } from '../utils/catatanHelpers';
import { dapatkanSapaan, formatTanggalLengkap } from '../utils/tanggal';

const KATEGORI_LIST: readonly FilterKategori[] = ['Semua', 'Lihat', 'Dengar', 'Tulis', 'Makan'];

const SEGMEN_TAMPILAN: ReadonlyArray<{ id: ModeTampilanBeranda; label: string; icon: string }> = [
  { id: 'grid', label: 'Grid', icon: 'grid_view' },
  { id: 'kalender', label: 'Kalender', icon: 'calendar_month' },
];

export function BerandaPage() {
  const catatanList = useAppStore((s) => s.catatanList);
  const isLoadingNotes = useAppStore((s) => s.isLoadingNotes);
  const filterKategori = useAppStore((s) => s.filterKategori);
  const setFilterKategori = useAppStore((s) => s.setFilterKategori);
  const modeTampilan = useAppStore((s) => s.modeTampilan);
  const setModeTampilan = useAppStore((s) => s.setModeTampilan);
  const selectedCalendarDate = useAppStore((s) => s.selectedCalendarDate);
  const setSelectedCalendarDate = useAppStore((s) => s.setSelectedCalendarDate);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openNewCatatan = useAppStore((s) => s.openNewCatatan);
  const openExistingCatatan = useAppStore((s) => s.openExistingCatatan);

  const googleConnected = useAppStore((s) => s.googleConnected);
  const googlePhotoUrl = useAppStore((s) => s.googlePhotoUrl);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const outboxCount = useAppStore((s) => s.outboxCount);
  const isOnline = useAppStore((s) => s.isOnline);
  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const refreshGoogleSessionAndSync = useAppStore((s) => s.refreshGoogleSessionAndSync);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [kutipan, setKutipan] = useState(() => pilihKutipanAcak());
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  const sekarang = useMemo(() => new Date(), []);
  const sapaan = dapatkanSapaan(sekarang);
  const tanggalLabel = formatTanggalLengkap(sekarang);

  const filteredNotes = useMemo(
    () => filterNotes(catatanList, { kategori: filterKategori }),
    [catatanList, filterKategori]
  );

  const handleGantiKutipan = () => {
    setKutipan((prev) => pilihKutipanAcak(prev.id));
  };

  const handleGoogleAction = async (mode: 'connect' | 'refresh') => {
    setIsConnectingGoogle(true);
    try {
      if (mode === 'connect') {
        await connectGoogleAccount();
      } else {
        await refreshGoogleSessionAndSync();
      }
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : 'Gagal menghubungkan ke akun Google.'
      );
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Header sapaan tegas, tanggal & avatar profil */}
      <section className="w-full min-w-0 flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-[28px] leading-[34px] font-semibold tracking-tight text-on-surface truncate">
            {sapaan}
          </h2>
          <p className="m3-body-medium text-on-surface-variant capitalize truncate">
            {tanggalLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('profil')}
          aria-label="Buka halaman Profil"
          className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 m3-state"
        >
          <span className="w-11 h-11 rounded-full bg-surface-container-lowest ring-2 ring-primary/20 shadow-[var(--elevation-card)] text-primary flex items-center justify-center overflow-hidden">
            {googlePhotoUrl ? (
              <img
                src={googlePhotoUrl}
                alt="Foto profil Google"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <MaterialIcon name="person" />
            )}
          </span>
        </button>
      </section>

      {/* Banner status Google berlatar putih bersih */}
      {!googleConnected ? (
        <section className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] p-4 flex flex-col tablet:flex-row tablet:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-primary-container text-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="cloud_upload" className="text-[22px]" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="m3-title-small text-on-surface">Simpan & sinkronkan ke Google Drive</p>
              <p className="m3-body-medium text-on-surface-variant">
                Selaraskan catatan dan PIN 6 angka di HP dan tablet.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isConnectingGoogle || !isOnline}
            onClick={() => void handleGoogleAction('connect')}
            className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center justify-center gap-2 shrink-0 self-end tablet:self-auto shadow-sm m3-state disabled:opacity-45"
          >
            <MaterialIcon name="login" className="text-[18px]" />
            <span>{isConnectingGoogle ? 'Menghubungkan…' : 'Masuk dengan Google'}</span>
          </button>
        </section>
      ) : syncStatus === 'perlu-login' && isOnline ? (
        <section className="w-full rounded-3xl bg-surface-container-lowest border border-cat-makan-border shadow-[var(--elevation-card)] p-4 flex flex-col tablet:flex-row tablet:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
              <MaterialIcon name="key_off" className="text-[22px]" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="m3-title-small text-on-surface">Sesi Google perlu diperbarui</p>
              <p className="m3-body-medium text-on-surface-variant">
                {outboxCount > 0
                  ? `${outboxCount} perubahan aman di antrean lokal. Perbarui sesi untuk sinkronisasi.`
                  : 'Masuk ulang singkat untuk menyinkronkan pembaruan perangkat lain.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isConnectingGoogle}
            onClick={() => void handleGoogleAction('refresh')}
            className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center justify-center gap-2 shrink-0 self-end tablet:self-auto shadow-sm m3-state disabled:opacity-45"
          >
            <MaterialIcon name="refresh" className="text-[18px]" />
            <span>{isConnectingGoogle ? 'Memproses…' : 'Perbarui sesi'}</span>
          </button>
        </section>
      ) : null}

      {/* Hero Kartu Kata Motivasi (gradien pastel cerah ala MindfulMe) */}
      <section
        aria-label="Kata motivasi hari ini"
        style={{
          background: 'var(--md-hero-gradient)',
          color: 'var(--md-hero-text)',
          borderColor: 'var(--md-hero-border)',
        }}
        className="w-full rounded-3xl border shadow-[var(--elevation-card)] px-5 pt-4 pb-5 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 text-primary m3-label-medium shadow-xs">
            <MaterialIcon name="auto_awesome" className="text-[15px]" />
            <span>Kata motivasi</span>
          </div>

          <button
            type="button"
            onClick={handleGantiKutipan}
            aria-label="Acak kutipan motivasi lain"
            title="Ganti kutipan"
            className="w-11 h-11 -mr-1.5 -my-1 rounded-full bg-white/70 text-primary flex items-center justify-center shrink-0 m3-state"
          >
            <MaterialIcon name="refresh" className="text-[20px]" />
          </button>
        </div>

        <p className="font-serif italic text-[17px] leading-[27px]">“{kutipan.teks}”</p>
      </section>

      {/* Filter chip kategori (rounded-full pastel bebas scrollbar) & Segmented button Grid/Kalender */}
      <section className="w-full min-w-0 flex flex-col tablet:flex-row tablet:items-center tablet:justify-between gap-3">
        <div
          className="w-full tablet:w-auto flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter kategori catatan"
        >
          {KATEGORI_LIST.map((kat) => {
            const selected = filterKategori === kat;
            const meta = kat === 'Semua' ? null : KATEGORI_META[kat];
            return (
              <button
                key={kat}
                type="button"
                onClick={() => setFilterKategori(kat)}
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
                className={`h-9 min-w-[48px] px-4 rounded-full border inline-flex items-center gap-1.5 whitespace-nowrap m3-label-medium transition-colors m3-state ${
                  selected
                    ? 'bg-primary text-on-primary border-transparent shadow-sm'
                    : kat === 'Semua'
                      ? 'bg-surface-container-lowest text-on-surface-variant border-outline-variant shadow-xs'
                      : ''
                }`}
              >
                {selected ? (
                  <MaterialIcon name="check" className="text-[17px]" />
                ) : meta ? (
                  <MaterialIcon name={meta.icon} className="text-[17px]" />
                ) : null}
                <span>{kat}</span>
              </button>
            );
          })}
        </div>

        {/* Segmented button Grid / Kalender */}
        <div
          role="group"
          aria-label="Mode tampilan daftar catatan"
          className="w-full tablet:w-auto grid grid-cols-2 tablet:inline-grid p-1 h-11 rounded-full bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] shrink-0"
        >
          {SEGMEN_TAMPILAN.map((segmen) => {
            const active = modeTampilan === segmen.id;
            return (
              <button
                key={segmen.id}
                type="button"
                onClick={() => setModeTampilan(segmen.id)}
                aria-pressed={active}
                className={`px-4 h-full rounded-full inline-flex items-center justify-center gap-1.5 whitespace-nowrap m3-label-large transition-colors m3-state ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-transparent text-on-surface-variant'
                }`}
              >
                <MaterialIcon name={active ? 'check' : segmen.icon} className="text-[18px]" />
                <span>{segmen.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Konten utama: Grid Masonry atau Kalender Bulanan */}
      {modeTampilan === 'kalender' ? (
        <KalenderBulanan
          notes={filteredNotes}
          selectedDate={selectedCalendarDate}
          onSelectDate={setSelectedCalendarDate}
          onOpenCatatan={(note) => openExistingCatatan(note.id)}
          onCreateForDate={(isoDate) => openNewCatatan(isoDate)}
        />
      ) : isLoadingNotes ? (
        <div className="w-full grid grid-cols-2 tablet:grid-cols-3 desktop:grid-cols-4 gap-3" aria-busy="true">
          {Array.from({ length: 4 }, (_, idx) => (
            <div key={idx} className="h-36 rounded-3xl bg-surface-container-highest/60 animate-pulse" />
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <section className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] px-6 py-12 flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-3xl bg-primary-container text-primary flex items-center justify-center">
            <MaterialIcon name="edit_note" className="text-[32px]" />
          </div>

          <div className="max-w-sm space-y-1.5">
            <h3 className="m3-title-medium text-on-surface">
              {filterKategori === 'Semua'
                ? 'Mulai catatan pertamamu'
                : `Belum ada catatan di kategori ${filterKategori}`}
            </h3>
            <p className="m3-body-medium text-on-surface-variant">
              {filterKategori === 'Semua'
                ? 'Semua catatanmu tersimpan aman di perangkat meski tanpa koneksi internet.'
                : 'Kamu bisa membuat catatan baru atau memilih kategori lain.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => openNewCatatan()}
            className="h-12 px-6 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 shadow-[var(--elevation-fab)] m3-state"
          >
            <MaterialIcon name="add" className="text-[20px]" />
            <span>Buat catatan</span>
          </button>
        </section>
      ) : (
        <section
          aria-label="Daftar catatan"
          className={
            filteredNotes.length === 1
              ? 'w-full grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-3'
              : 'w-full columns-2 tablet:columns-3 desktop:columns-4 gap-3.5'
          }
        >
          {filteredNotes.map((note) => (
            <CatatanCard
              key={note.id}
              catatan={note}
              onOpen={(item) => openExistingCatatan(item.id)}
            />
          ))}
        </section>
      )}
    </div>
  );
}
