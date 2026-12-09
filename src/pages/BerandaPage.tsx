import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { AyatHarianCard } from '../components/AyatHarianCard';
import { CatatanCard } from '../components/CatatanCard';
import { GoogleCalendarCard } from '../components/GoogleCalendarCard';
import { SketchDoodle } from '../components/SketchDoodle';
import { KalenderBulanan } from '../components/KalenderBulanan';
import { KATEGORI_META } from '../components/KategoriChip';
import { KoleksiDialog } from '../components/KoleksiDialog';
import { KoleksiFilterBar } from '../components/KoleksiFilterBar';
import { getWarnaOption } from '../config/warna';
import { countNotesPerKoleksi, matchesKoleksiFilter } from '../db/koleksiRepo';
import type { CatatanRecord, KoleksiItem } from '../db/database';
import { MaterialIcon } from '../components/MaterialIcon';
import { KATEGORI_AKTIF } from '../config/fitur';
import { DAFTAR_AYAT } from '../data/ayatHarian';
import { pilihKutipanAcak } from '../data/kutipan';
import {
  useAppStore,
  type FilterKategori,
  type ModeTampilanBeranda,
} from '../stores/useAppStore';
import { ayatHariIni } from '../utils/ayatHarian';
import { filterNotes } from '../utils/catatanHelpers';
import { dapatkanSapaan, formatTanggalLengkap } from '../utils/tanggal';

const KATEGORI_LIST: readonly FilterKategori[] = ['Semua', 'Lihat', 'Dengar', 'Tulis', 'Makan'];

const VIEW_MODE_OPTIONS: ReadonlyArray<{ id: ModeTampilanBeranda; label: string; icon: string }> = [
  { id: 'grid', label: 'Tampilan Grid', icon: 'dashboard' },
  { id: 'list', label: 'Tampilan Daftar', icon: 'view_agenda' },
  { id: 'kalender', label: 'Tampilan Kalender', icon: 'calendar_month' },
];

export function BerandaPage({ isSplitPaneOpen = false }: { isSplitPaneOpen?: boolean } = {}) {
  const catatanList = useAppStore((s) => s.catatanList);
  const arsipList = useAppStore((s) => s.arsipList);
  const isLoadingNotes = useAppStore((s) => s.isLoadingNotes);
  const storedFilterKategori = useAppStore((s) => s.filterKategori);
  const setFilterKategori = useAppStore((s) => s.setFilterKategori);
  const modeTampilan = useAppStore((s) => s.modeTampilan);
  const setModeTampilan = useAppStore((s) => s.setModeTampilan);
  const selectedCalendarDate = useAppStore((s) => s.selectedCalendarDate);
  const setSelectedCalendarDate = useAppStore((s) => s.setSelectedCalendarDate);
  const showMotivationCard = useAppStore((s) => s.showMotivationCard);
  const berandaKartuMode = useAppStore((s) => s.berandaKartuMode);
  const openNewCatatan = useAppStore((s) => s.openNewCatatan);
  const openExistingCatatan = useAppStore((s) => s.openExistingCatatan);
  const openArsip = useAppStore((s) => s.openArsip);
  const archiveCatatanMany = useAppStore((s) => s.archiveCatatanMany);
  const trashCatatanMany = useAppStore((s) => s.trashCatatanMany);
  const moveCatatanKoleksiMany = useAppStore((s) => s.moveCatatanKoleksiMany);
  const koleksiList = useAppStore((s) => s.koleksiList);
  const filterKoleksiId = useAppStore((s) => s.filterKoleksiId);
  const setFilterKoleksiId = useAppStore((s) => s.setFilterKoleksiId);
  const [koleksiDialog, setKoleksiDialog] = useState<{ open: boolean; koleksi: KoleksiItem | null }>({
    open: false,
    koleksi: null,
  });

  const [showViewMenu, setShowViewMenu] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showMoveTagSheet, setShowMoveTagSheet] = useState(false);
  const [isBulkBusy, setIsBulkBusy] = useState(false);

  const googleConnected = useAppStore((s) => s.googleConnected);
  const isOnline = useAppStore((s) => s.isOnline);
  const homeBackground = useAppStore((s) => s.homeBackground);
  const hasHomeBackground = Boolean(homeBackground.imageDataUrl);
  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [kutipan] = useState(() => pilihKutipanAcak());
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  // Saat kategori dinonaktifkan, Beranda selalu menampilkan semua catatan.
  const filterKategori: FilterKategori = KATEGORI_AKTIF ? storedFilterKategori : 'Semua';

  const sekarang = useMemo(() => new Date(), []);
  const sapaan = dapatkanSapaan(sekarang);
  const tanggalCompact = format(sekarang, 'EEE, d MMM', { locale: localeId });
  const ayatHariIniItem = useMemo(() => ayatHariIni(sekarang, DAFTAR_AYAT), [sekarang]);

  const validKoleksiIds = useMemo(() => new Set(koleksiList.map((k) => k.id)), [koleksiList]);
  const koleksiCounts = useMemo(() => countNotesPerKoleksi(catatanList, validKoleksiIds), [catatanList, validKoleksiIds]);
  const filteredNotes = useMemo(
    () =>
      filterNotes(catatanList, { kategori: filterKategori }).filter((note) =>
        matchesKoleksiFilter(note, filterKoleksiId, validKoleksiIds)
      ),
    [catatanList, filterKategori, filterKoleksiId, validKoleksiIds]
  );
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  useEffect(() => {
    const validIds = new Set(filteredNotes.map((n) => n.id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [filteredNotes]);

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds([]);
    setShowMoveTagSheet(false);
  };

  const toggleNoteSelection = (note: CatatanRecord) => {
    setSelectedIds((prev) =>
      prev.includes(note.id) ? prev.filter((id) => id !== note.id) : [...prev, note.id],
    );
  };

  const toggleSelectAllFiltered = () => {
    if (selectedIds.length === filteredNotes.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredNotes.map((n) => n.id));
    }
  };

  const handleBulkAction = async (action: () => Promise<void>) => {
    if (isBulkBusy || selectedIds.length === 0) return;
    setIsBulkBusy(true);
    try {
      await action();
      exitSelectionMode();
    } finally {
      setIsBulkBusy(false);
    }
  };

  const handleGoogleConnect = async () => {
    setIsConnectingGoogle(true);
    try {
      await connectGoogleAccount();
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
        testId: 'connect-google-button',
        disabled: isConnectingGoogle || !isOnline,
      }
    : null;

  return (
    <div
      style={{ rowGap: 'var(--ui-home-space)' }}
      className="w-full min-w-0 flex flex-col"
    >
      {/* Sapaan & tanggal compact berdampingan */}
      <section className="w-full flex items-center justify-between gap-3 pt-1">
        <h2
          data-testid="home-greeting"
          className={`text-[length:var(--ui-greeting-size)] leading-[var(--ui-greeting-lh)] font-extrabold tracking-tight text-on-surface truncate ${
            hasHomeBackground
              ? 'px-3.5 py-1 rounded-full bg-[var(--glass-card-bg)] backdrop-blur-md shadow-[var(--elevation-card)]'
              : ''
          }`}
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

      {/* Kartu Beranda opsional: Motivasi (teks berjalan) atau Ayat harian (statis) */}
      {showMotivationCard &&
        (berandaKartuMode === 'ayat' && ayatHariIniItem ? (
          <AyatHarianCard ayat={ayatHariIniItem} hasHomeBackground={hasHomeBackground} />
        ) : (
          <section
            aria-label="Kata motivasi hari ini"
            data-testid="motivation-widget"
            className="w-full h-11 rounded-full bg-[var(--accent-mint)] flex items-center gap-2 px-3.5 overflow-hidden"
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
          </section>
        ))}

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
            onClick={() => void handleGoogleConnect()}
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
                style={
                  selected
                    ? {
                        backgroundColor: 'var(--glass-card-bg)',
                        border: `2px solid ${meta ? meta.colorVar : 'var(--md-primary)'}`,
                      }
                    : {
                        backgroundColor: 'var(--glass-bg)',
                        border: '1px solid var(--md-outline)',
                      }
                }
                className={`h-9 px-4 rounded-full backdrop-blur-md inline-flex items-center gap-1.5 m3-label-large font-bold shadow-[var(--elevation-card)] transition-[background-color,border-color,color] duration-200 ${
                  selected ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {meta && (
                  <span
                    style={selected ? { color: meta.colorVar } : undefined}
                    className="inline-flex shrink-0"
                  >
                    <MaterialIcon name={meta.icon} className="text-[16px]" />
                  </span>
                )}
                <span>{kat}</span>
              </button>
            );
          })}
        </section>
      )}

      {/* Baris sebaris: Filter tag horizontal + tombol opsi titik tiga */}
      <section className="w-full space-y-2.5">
        <div className="w-full flex items-center gap-2 relative">
          <KoleksiFilterBar
            koleksiList={koleksiList}
            value={filterKoleksiId}
            onChange={setFilterKoleksiId}
            counts={koleksiCounts}
            onCreate={() => setKoleksiDialog({ open: true, koleksi: null })}
            onEdit={(k) => setKoleksiDialog({ open: true, koleksi: k })}
            testIdPrefix="home-koleksi"
          />

          <div className="shrink-0 relative">
            <button
              type="button"
              onClick={() => setShowViewMenu((prev) => !prev)}
              aria-label="Opsi tampilan dan pilihan ganda"
              aria-expanded={showViewMenu}
              data-testid="home-view-menu-button"
              className="w-10 h-10 rounded-full bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-card)] flex items-center justify-center shrink-0 transition-transform active:scale-95"
            >
              <MaterialIcon name="more_vert" />
            </button>

            {showViewMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowViewMenu(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  aria-label="Menu opsi tampilan Beranda"
                  data-testid="home-view-menu"
                  className="glass animate-panel-pop absolute right-0 top-12 z-40 w-60 rounded-3xl p-1.5 shadow-[var(--elevation-dialog)] space-y-0.5"
                >
                  {VIEW_MODE_OPTIONS.map((opt) => {
                    const active = modeTampilan === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setModeTampilan(opt.id);
                          if (opt.id === 'kalender' && selectionMode) {
                            exitSelectionMode();
                          }
                          setShowViewMenu(false);
                        }}
                        data-testid={`view-mode-${opt.id}-button`}
                        className={`w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold transition-colors ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'text-on-surface hover:bg-[var(--sketch-soft)]'
                        }`}
                      >
                        <MaterialIcon name={opt.icon} filled={active} className="text-[19px]" />
                        <span className="flex-1">{opt.label}</span>
                        {active && <MaterialIcon name="check" className="text-[17px]" />}
                      </button>
                    );
                  })}

                  <div className="border-t border-[var(--md-outline-variant)] my-1" />

                  <button
                    type="button"
                    role="menuitem"
                    disabled={filteredNotes.length === 0}
                    onClick={() => {
                      setShowViewMenu(false);
                      if (selectionMode) {
                        exitSelectionMode();
                      } else {
                        if (modeTampilan === 'kalender') setModeTampilan('grid');
                        setSelectionMode(true);
                      }
                    }}
                    data-testid="home-multiselect-toggle-button"
                    className="w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold text-on-surface hover:bg-[var(--sketch-soft)] disabled:opacity-40"
                  >
                    <MaterialIcon
                      name={selectionMode ? 'close' : 'checklist'}
                      className="text-[19px] text-primary"
                    />
                    <span className="flex-1">
                      {selectionMode ? 'Keluar Pilih Beberapa' : 'Pilih Beberapa'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowViewMenu(false);
                      openArsip();
                    }}
                    data-testid="home-open-archive-button"
                    className="w-full h-11 px-3.5 rounded-2xl flex items-center gap-3 text-left text-[13px] font-bold text-on-surface hover:bg-[var(--sketch-soft)]"
                  >
                    <MaterialIcon name="archive" className="text-[19px] text-secondary" />
                    <span className="flex-1">Lihat Arsip</span>
                    {arsipList.length > 0 && (
                      <span className="h-5 px-2 rounded-full bg-[var(--sketch-soft)] text-[11px] font-bold text-on-surface-variant inline-flex items-center">
                        {arsipList.length}
                      </span>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {selectionMode && (
          <div className="w-full flex items-center justify-between gap-2 px-1 animate-panel-pop">
            <span
              className={
                hasHomeBackground
                  ? 'px-3 py-1 rounded-full bg-[var(--glass-card-bg)] backdrop-blur-md text-[13px] font-extrabold text-on-surface shadow-[var(--elevation-card)]'
                  : 'text-[13px] font-extrabold text-on-surface'
              }
            >
              {selectedIds.length} dipilih
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                data-testid="home-multiselect-select-all-button"
                className="h-8 px-3 rounded-full bg-[var(--sketch-paper)] text-on-surface text-[12px] font-bold shadow-[var(--elevation-card)]"
              >
                {selectedIds.length === filteredNotes.length && filteredNotes.length > 0
                  ? 'Hapus pilihan'
                  : 'Pilih semua'}
              </button>
              <button
                type="button"
                onClick={exitSelectionMode}
                data-testid="home-multiselect-cancel-button"
                className="h-8 px-3 rounded-full bg-primary text-on-primary text-[12px] font-bold shadow-[var(--elevation-card)]"
              >
                Batal
              </button>
            </div>
          </div>
        )}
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
        modeTampilan === 'list' ? (
          <div className="w-full flex flex-col gap-2.5" aria-busy="true">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-20 rounded-[24px] bg-surface-container-highest/60 animate-pulse" />
            ))}
          </div>
        ) : (
          <div
            className={
              isSplitPaneOpen
                ? 'w-full beranda-masonry columns-1 md:columns-2 desktop:columns-4'
                : 'w-full beranda-masonry columns-2 tablet:columns-4 desktop:columns-6'
            }
            aria-busy="true"
          >
            {[150, 210, 180, 130, 190, 160].map((h, idx) => (
              <div key={idx} style={{ height: h }} className="mb-[var(--ui-card-mb)] rounded-[var(--ui-card-radius)] bg-surface-container-highest/60 animate-pulse" />
            ))}
          </div>
        )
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
      ) : modeTampilan === 'list' ? (
        <section
          aria-label="Daftar catatan"
          data-testid="notes-list"
          style={{ rowGap: 'var(--ui-grid-gap)' }}
          className="w-full flex flex-col"
        >
          {filteredNotes.map((note) => (
            <CatatanCard
              key={note.id}
              catatan={note}
              layout="list"
              selectionMode={selectionMode}
              selected={selectedIdSet.has(note.id)}
              onToggleSelect={toggleNoteSelection}
              onOpen={(item) => openExistingCatatan(item.id)}
            />
          ))}
        </section>
      ) : (
        <section
          aria-label="Daftar catatan"
          data-testid="notes-masonry"
          className={
            isSplitPaneOpen
              ? filteredNotes.length === 1
                ? 'w-full beranda-masonry columns-1'
                : filteredNotes.length === 2
                  ? 'w-full beranda-masonry columns-1 md:columns-2'
                  : filteredNotes.length === 3
                    ? 'w-full beranda-masonry columns-1 md:columns-2 desktop:columns-3'
                    : 'w-full beranda-masonry columns-1 md:columns-2 desktop:columns-4'
              : filteredNotes.length === 1
                ? 'w-full beranda-masonry columns-1'
                : filteredNotes.length === 2
                  ? 'w-full beranda-masonry columns-2'
                  : filteredNotes.length === 3
                    ? 'w-full beranda-masonry columns-2 tablet:columns-3'
                    : filteredNotes.length === 4
                      ? 'w-full beranda-masonry columns-2 tablet:columns-4'
                      : filteredNotes.length === 5
                        ? 'w-full beranda-masonry columns-2 tablet:columns-4 desktop:columns-5'
                        : 'w-full beranda-masonry columns-2 tablet:columns-4 desktop:columns-6'
          }
        >
          {filteredNotes.map((note) => (
            <CatatanCard
              key={note.id}
              catatan={note}
              layout="grid"
              compactGrid
              selectionMode={selectionMode}
              selected={selectedIdSet.has(note.id)}
              onToggleSelect={toggleNoteSelection}
              onOpen={(item) => openExistingCatatan(item.id)}
            />
          ))}
        </section>
      )}

      {/* Bottom Sheet Aksi Massal saat ada catatan yang dicentang */}
      {selectionMode && selectedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-2 tablet:px-4 pointer-events-none">
          <section
            role="region"
            aria-label="Aksi catatan terpilih"
            data-testid="home-bulk-action-sheet"
            className="pointer-events-auto max-w-lg mx-auto rounded-t-[28px] tablet:rounded-[28px] tablet:mb-4 bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-dialog)] border border-[var(--md-outline-variant)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3 animate-panel-pop"
          >
            <div className="w-10 h-1 rounded-full bg-[var(--md-outline)]/50 mx-auto" aria-hidden="true" />

            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] font-extrabold text-on-surface">
                {selectedIds.length} catatan dipilih
              </p>
              <div className="flex items-center gap-2">
                {showMoveTagSheet ? (
                  <button
                    type="button"
                    onClick={() => setShowMoveTagSheet(false)}
                    className="text-[12px] font-bold text-primary px-2.5 py-1 rounded-full hover:bg-[var(--sketch-soft)]"
                  >
                    Kembali
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    className="text-[12px] font-bold text-primary px-2.5 py-1 rounded-full hover:bg-[var(--sketch-soft)]"
                  >
                    {selectedIds.length === filteredNotes.length ? 'Kosongkan' : 'Pilih semua'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={exitSelectionMode}
                  className="text-[12px] font-bold text-on-surface-variant px-2.5 py-1 rounded-full hover:bg-[var(--sketch-soft)]"
                >
                  Batal
                </button>
              </div>
            </div>

            {showMoveTagSheet ? (
              <div data-testid="bulk-move-tag-picker" className="space-y-2.5">
                <p className="text-[12px] font-bold text-on-surface-variant">
                  Pilih tag tujuan untuk {selectedIds.length} catatan:
                </p>
                <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto py-0.5">
                  <button
                    type="button"
                    disabled={isBulkBusy}
                    onClick={() => void handleBulkAction(() => moveCatatanKoleksiMany(selectedIds, null))}
                    data-testid="bulk-move-tag-none"
                    className="h-9 px-3.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[13px] font-bold inline-flex items-center gap-1.5 m3-state disabled:opacity-50"
                  >
                    <MaterialIcon name="label_off" className="text-[16px]" />
                    <span>Tanpa tag</span>
                  </button>
                  {koleksiList.map((k) => {
                    const warna = getWarnaOption(k.warna);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        disabled={isBulkBusy}
                        onClick={() =>
                          void handleBulkAction(() => moveCatatanKoleksiMany(selectedIds, k.id))
                        }
                        data-testid={`bulk-move-tag-${k.id}`}
                        style={
                          warna
                            ? { backgroundColor: warna.dot, color: warna.onDot }
                            : undefined
                        }
                        className="h-9 px-3.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 shadow-[var(--elevation-card)] m3-state disabled:opacity-50"
                      >
                        <MaterialIcon name="label" className="text-[16px]" />
                        <span>{k.nama}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={isBulkBusy}
                  onClick={() => void handleBulkAction(() => trashCatatanMany(selectedIds))}
                  data-testid="bulk-delete-button"
                  className="h-11 px-3 rounded-2xl bg-error-container text-on-error-container text-[13px] font-bold inline-flex items-center justify-center gap-1.5 m3-state disabled:opacity-50"
                >
                  <MaterialIcon name="delete_outline" className="text-[18px]" />
                  <span>Hapus</span>
                </button>

                <button
                  type="button"
                  disabled={isBulkBusy}
                  onClick={() => void handleBulkAction(() => archiveCatatanMany(selectedIds))}
                  data-testid="bulk-archive-button"
                  className="h-11 px-3 rounded-2xl bg-[var(--accent-sky)] text-on-surface text-[13px] font-bold inline-flex items-center justify-center gap-1.5 m3-state disabled:opacity-50"
                >
                  <MaterialIcon name="archive" className="text-[18px]" />
                  <span>Arsip</span>
                </button>

                <button
                  type="button"
                  disabled={isBulkBusy}
                  onClick={() => setShowMoveTagSheet(true)}
                  data-testid="bulk-move-tag-button"
                  className="h-11 px-3 rounded-2xl bg-primary text-on-primary text-[13px] font-bold inline-flex items-center justify-center gap-1.5 shadow-[var(--elevation-fab)] m3-state disabled:opacity-50"
                >
                  <MaterialIcon name="label" className="text-[18px]" />
                  <span>Tag</span>
                </button>
              </div>
            )}
          </section>
        </div>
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
