import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { CatatanCard } from '../components/CatatanCard';
import { GoogleCalendarCard } from '../components/GoogleCalendarCard';
import { SketchDoodle } from '../components/SketchDoodle';
import { KalenderBulanan } from '../components/KalenderBulanan';
import { KATEGORI_META } from '../components/KategoriChip';
import { KoleksiDialog } from '../components/KoleksiDialog';
import { KoleksiFilterBar } from '../components/KoleksiFilterBar';
import { countNotesPerKoleksi, matchesKoleksiFilter } from '../db/koleksiRepo';
import type { KoleksiItem } from '../db/database';
import { MaterialIcon } from '../components/MaterialIcon';
import { KATEGORI_AKTIF } from '../config/fitur';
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
  { id: 'grid', label: 'Grid', icon: 'dashboard' },
  { id: 'kalender', label: 'Kalender', icon: 'calendar_month' },
];

export function BerandaPage() {
  const catatanList = useAppStore((s) => s.catatanList);
  const isLoadingNotes = useAppStore((s) => s.isLoadingNotes);
  const storedFilterKategori = useAppStore((s) => s.filterKategori);
  const setFilterKategori = useAppStore((s) => s.setFilterKategori);
  const modeTampilan = useAppStore((s) => s.modeTampilan);
  const setModeTampilan = useAppStore((s) => s.setModeTampilan);
  const selectedCalendarDate = useAppStore((s) => s.selectedCalendarDate);
  const setSelectedCalendarDate = useAppStore((s) => s.setSelectedCalendarDate);
  const openNewCatatan = useAppStore((s) => s.openNewCatatan);
  const openExistingCatatan = useAppStore((s) => s.openExistingCatatan);
  const koleksiList = useAppStore((s) => s.koleksiList);
  const filterKoleksiId = useAppStore((s) => s.filterKoleksiId);
  const setFilterKoleksiId = useAppStore((s) => s.setFilterKoleksiId);
  const [koleksiDialog, setKoleksiDialog] = useState<{ open: boolean; koleksi: KoleksiItem | null }>({
    open: false,
    koleksi: null,
  });

  const googleConnected = useAppStore((s) => s.googleConnected);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const outboxCount = useAppStore((s) => s.outboxCount);
  const isOnline = useAppStore((s) => s.isOnline);
  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const refreshGoogleSessionAndSync = useAppStore((s) => s.refreshGoogleSessionAndSync);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [kutipan, setKutipan] = useState(() => pilihKutipanAcak());
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  // Saat kategori dinonaktifkan, Beranda selalu menampilkan semua catatan.
  const filterKategori: FilterKategori = KATEGORI_AKTIF ? storedFilterKategori : 'Semua';

  const sekarang = useMemo(() => new Date(), []);
  const sapaan = dapatkanSapaan(sekarang);
  const tanggalCompact = format(sekarang, 'EEE, d MMM', { locale: localeId });

  const validKoleksiIds = useMemo(() => new Set(koleksiList.map((k) => k.id)), [koleksiList]);
  const koleksiCounts = useMemo(() => countNotesPerKoleksi(catatanList, validKoleksiIds), [catatanList, validKoleksiIds]);
  const filteredNotes = useMemo(
    () =>
      filterNotes(catatanList, { kategori: filterKategori }).filter((note) =>
        matchesKoleksiFilter(note, filterKoleksiId, validKoleksiIds)
      ),
    [catatanList, filterKategori, filterKoleksiId, validKoleksiIds]
  );
  const activeKoleksi = koleksiList.find((k) => k.id === filterKoleksiId);

  const handleGoogleAction = async (mode: 'connect' | 'refresh') => {
    setIsConnectingGoogle(true);
    try {
      if (mode === 'connect') await connectGoogleAccount();
      else await refreshGoogleSessionAndSync();
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Gagal menghubungkan ke akun Google.');
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const googleBanner = !googleConnected
    ? {
        icon: 'cloud_upload',
        title: 'Simpan & sinkronkan ke Google Drive',
        body: 'Selaraskan catatan dan PIN 6 angka di HP dan tablet.',
        action: isConnectingGoogle ? 'Menghubungkan…' : 'Masuk dengan Google',
        actionIcon: 'login',
        mode: 'connect' as const,
        testId: 'connect-google-button',
        disabled: isConnectingGoogle || !isOnline,
      }
    : syncStatus === 'perlu-login' && isOnline
      ? {
          icon: 'key_off',
          title: 'Sesi Google perlu diperbarui',
          body:
            outboxCount > 0
              ? `${outboxCount} perubahan aman di antrean lokal. Perbarui sesi untuk sinkronisasi.`
              : 'Masuk ulang singkat untuk menyinkronkan pembaruan perangkat lain.',
          action: isConnectingGoogle ? 'Memproses…' : 'Perbarui sesi',
          actionIcon: 'refresh',
          mode: 'refresh' as const,
          testId: 'refresh-google-session-button',
          disabled: isConnectingGoogle,
        }
      : null;

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Sapaan & tanggal compact berdampingan */}
      <section className="w-full flex items-center justify-between gap-3 pt-1">
        <h2
          data-testid="home-greeting"
          className="text-[26px] leading-8 font-extrabold tracking-tight text-on-surface truncate"
        >
          <span className="highlight-yellow">{sapaan}</span>
        </h2>
        <span
          data-testid="home-date-chip"
          title={formatTanggalLengkap(sekarang)}
          className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] text-[13px] font-bold text-on-surface capitalize"
        >
          <MaterialIcon name="today" className="text-[16px] text-primary" />
          {tanggalCompact}
        </span>
      </section>

      {/* Running text motivasi sebaris yang seamless */}
      <section
        aria-label="Kata motivasi hari ini"
        className="w-full h-11 rounded-full bg-[var(--accent-mint)] flex items-center gap-1 pl-3.5 pr-1 overflow-hidden"
      >
        <MaterialIcon name="auto_awesome" filled className="text-[18px] text-primary shrink-0" />
        <div className="marquee-mask flex-1 min-w-0 overflow-hidden" data-testid="motivation-marquee">
          <div className="marquee-track" key={kutipan.id}>
            {[0, 1].map((copy) => (
              <span
                key={copy}
                aria-hidden={copy === 1}
                className="whitespace-nowrap pr-16 text-[14px] font-semibold text-[var(--md-on-primary-container)] italic"
              >
                “{kutipan.teks}”
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setKutipan((prev) => pilihKutipanAcak(prev.id))}
          aria-label="Acak kutipan motivasi lain"
          title="Ganti kutipan"
          data-testid="refresh-motivation-button"
          className="w-9 h-9 rounded-full bg-[var(--sketch-paper)] text-primary flex items-center justify-center shrink-0 shadow-[var(--elevation-card)] active:scale-95 transition-transform"
        >
          <MaterialIcon name="refresh" className="text-[18px]" />
        </button>
      </section>

      {googleBanner && (
        <section className="soft-card w-full bg-[var(--sketch-paper)] p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-full bg-[var(--accent-yellow-soft)] text-on-surface flex items-center justify-center shrink-0">
            <MaterialIcon name={googleBanner.icon} className="text-[22px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-on-surface">{googleBanner.title}</p>
            <p className="m3-body-medium text-on-surface-variant">{googleBanner.body}</p>
          </div>
          <button
            type="button"
            disabled={googleBanner.disabled}
            onClick={() => void handleGoogleAction(googleBanner.mode)}
            data-testid={googleBanner.testId}
            aria-label={googleBanner.action}
            className="h-10 px-4 rounded-full bg-primary text-on-primary text-[13px] inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
          >
            <MaterialIcon name={googleBanner.actionIcon} className="text-[18px]" />
            <span className="hidden min-[420px]:inline">{googleBanner.action}</span>
          </button>
        </section>
      )}

      <GoogleCalendarCard />

      {KATEGORI_AKTIF && (
        <section className="w-full flex flex-wrap items-center gap-2" role="group" aria-label="Filter kategori catatan">
          {KATEGORI_LIST.map((kat) => {
            const selected = filterKategori === kat;
            const meta = kat === 'Semua' ? null : KATEGORI_META[kat];
            return (
              <button
                key={kat}
                type="button"
                onClick={() => setFilterKategori(kat)}
                aria-pressed={selected}
                className={`h-9 px-4 rounded-full inline-flex items-center gap-1.5 text-[13px] font-bold transition-colors ${
                  selected ? 'bg-primary text-on-primary' : 'bg-[var(--sketch-paper)] text-on-surface-variant shadow-[var(--elevation-card)]'
                }`}
              >
                {meta && <MaterialIcon name={meta.icon} className="text-[16px]" />}
                <span>{kat}</span>
              </button>
            );
          })}
        </section>
      )}

      {/* Koleksi: chip bulat yang bisa dibuat sendiri */}
      <KoleksiFilterBar
        koleksiList={koleksiList}
        value={filterKoleksiId}
        onChange={setFilterKoleksiId}
        counts={koleksiCounts}
        onCreate={() => setKoleksiDialog({ open: true, koleksi: null })}
        onEdit={(k) => setKoleksiDialog({ open: true, koleksi: k })}
        testIdPrefix="home-koleksi"
      />

      {/* Judul bagian + toggle Grid/Kalender bulat */}
      <section className="w-full flex items-center justify-between gap-3">
        <p className="text-[17px] font-extrabold text-on-surface">
          {activeKoleksi ? activeKoleksi.nama : filterKoleksiId ? 'Tanpa koleksi' : 'Catatanku'}{' '}
          <span className="text-on-surface-variant font-bold">· {filteredNotes.length}</span>
        </p>
        <div
          role="group"
          aria-label="Mode tampilan daftar catatan"
          className="inline-flex p-1 h-11 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] shrink-0"
        >
          {SEGMEN_TAMPILAN.map((segmen) => {
            const active = modeTampilan === segmen.id;
            return (
              <button
                key={segmen.id}
                type="button"
                onClick={() => setModeTampilan(segmen.id)}
                aria-pressed={active}
                aria-label={segmen.label}
                data-testid={`view-mode-${segmen.id}-button`}
                className={`h-full rounded-full inline-flex items-center justify-center gap-1.5 text-[13px] font-bold transition-[background-color,padding,color] duration-300 ${
                  active ? 'bg-primary text-on-primary px-3.5' : 'w-9 text-on-surface-variant'
                }`}
              >
                <MaterialIcon name={segmen.icon} filled={active} className="text-[18px]" />
                {active && <span>{segmen.label}</span>}
              </button>
            );
          })}
        </div>
      </section>

      {modeTampilan === 'kalender' ? (
        <KalenderBulanan
          notes={filteredNotes}
          selectedDate={selectedCalendarDate}
          onSelectDate={setSelectedCalendarDate}
          onOpenCatatan={(note) => openExistingCatatan(note.id)}
          onCreateForDate={(isoDate) => openNewCatatan(isoDate)}
        />
      ) : isLoadingNotes ? (
        <div className="w-full columns-2 tablet:columns-3 desktop:columns-4 gap-3" aria-busy="true">
          {[150, 210, 180, 130].map((h, idx) => (
            <div key={idx} style={{ height: h }} className="mb-3 rounded-[26px] bg-surface-container-highest/60 animate-pulse" />
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <section className="soft-card w-full bg-[var(--sketch-paper)] px-6 py-10 flex flex-col items-center text-center gap-4">
          <SketchDoodle variant="catatan" className="w-44 h-36 animate-sketch-wiggle" />
          <div className="max-w-sm space-y-1.5">
            <h3 className="text-[17px] font-extrabold text-on-surface">
              {filterKoleksiId && catatanList.length > 0 ? 'Koleksi ini masih kosong' : 'Mulai catatan pertamamu'}
            </h3>
            <p className="m3-body-medium text-on-surface-variant">
              Semua catatanmu tersimpan aman di perangkat meski tanpa koneksi internet.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openNewCatatan()}
            data-testid="empty-create-note-button"
            className="h-12 px-6 rounded-full bg-primary text-on-primary inline-flex items-center gap-2 shadow-[var(--elevation-fab)]"
          >
            <MaterialIcon name="add" className="text-[20px]" />
            <span>Buat catatan</span>
          </button>
        </section>
      ) : (
        <section aria-label="Daftar catatan" data-testid="notes-masonry" className="w-full columns-2 tablet:columns-3 desktop:columns-4 gap-3">
          {filteredNotes.map((note) => (
            <CatatanCard key={note.id} catatan={note} onOpen={(item) => openExistingCatatan(item.id)} />
          ))}
        </section>
      )}
      <KoleksiDialog
        open={koleksiDialog.open}
        koleksi={koleksiDialog.koleksi}
        onClose={() => setKoleksiDialog({ open: false, koleksi: null })}
        onSaved={(item) => {
          if (!koleksiDialog.koleksi) setFilterKoleksiId(item.id);
        }}
      />
    </div>
  );
}
