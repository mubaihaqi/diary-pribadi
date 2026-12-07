import { MoodInsightsCard } from '../components/MoodInsightsCard';
import { WeeklyRecapButton } from '../components/WeeklyRecapButton';
import { useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore, type ThemePreference } from '../stores/useAppStore';
import { AUTO_LOCK_OPTIONS, getAutoLockOption } from '../utils/pinLockPolicy';
import { UI_SCALE_OPTIONS, getUiScaleOption } from '../utils/uiScale';
import { PALETTE_OPTIONS } from '../utils/palette';

const THEME_OPTIONS: ReadonlyArray<{ id: ThemePreference; label: string; icon: string }> = [
  { id: 'light', label: 'Terang', icon: 'light_mode' },
  { id: 'dark', label: 'Gelap', icon: 'dark_mode' },
  { id: 'system', label: 'Sistem', icon: 'contrast' },
];

export function ProfilPage() {
  const lockApp = useAppStore((s) => s.lockApp);
  const openArsip = useAppStore((s) => s.openArsip);
  const openSampah = useAppStore((s) => s.openSampah);
  const catatanList = useAppStore((s) => s.catatanList);
  const arsipList = useAppStore((s) => s.arsipList);
  const sampahList = useAppStore((s) => s.sampahList);

  const googleConnected = useAppStore((s) => s.googleConnected);
  const googleEmail = useAppStore((s) => s.googleEmail);
  const googleName = useAppStore((s) => s.googleName);
  const googlePhotoUrl = useAppStore((s) => s.googlePhotoUrl);
  const spreadsheetId = useAppStore((s) => s.spreadsheetId);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const syncMessage = useAppStore((s) => s.syncMessage);
  const isOnline = useAppStore((s) => s.isOnline);
  const themeMode = useAppStore((s) => s.themeMode);
  const palette = useAppStore((s) => s.palette);
  const uiScale = useAppStore((s) => s.uiScale);

  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const disconnectGoogleAccount = useAppStore((s) => s.disconnectGoogleAccount);
  const syncNow = useAppStore((s) => s.syncNow);
  // Dinonaktifkan sementara bersama tombol Detail kartu Google Drive & Sheets
  // const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const setPalette = useAppStore((s) => s.setPalette);
  const setUiScale = useAppStore((s) => s.setUiScale);
  const exportLocalBackup = useAppStore((s) => s.exportLocalBackup);
  const importLocalBackup = useAppStore((s) => s.importLocalBackup);
  const pinEnabled = useAppStore((s) => s.pinEnabled);
  const autoLockTimeout = useAppStore((s) => s.autoLockTimeout);
  const setupPin = useAppStore((s) => s.setupPin);
  const changePin = useAppStore((s) => s.changePin);
  const disablePin = useAppStore((s) => s.disablePin);
  const setAutoLockTimeout = useAppStore((s) => s.setAutoLockTimeout);
  const showCalendarCard = useAppStore((s) => s.showCalendarCard);
  const setShowCalendarCard = useAppStore((s) => s.setShowCalendarCard);
  const showMotivationCard = useAppStore((s) => s.showMotivationCard);
  const setShowMotivationCard = useAppStore((s) => s.setShowMotivationCard);

  const [isBusy, setIsBusy] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [appearanceSheetOpen, setAppearanceSheetOpen] = useState(false);

  // State Ekspor/Impor Cadangan JSON
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupBusy, setBackupBusy] = useState<'idle' | 'export' | 'import'>('idle');
  const [backupFeedback, setBackupFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // State Dialog Kunci PIN (aktifkan, ganti, nonaktifkan)
  const [pinDialogMode, setPinDialogMode] = useState<'closed' | 'enable' | 'change' | 'disable'>('closed');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const { viewportHeight, keyboardHeight, isKeyboardOpen } = useVisualViewport();

  const handleConnect = async () => {
    setIsBusy(true);
    setAccountError(null);
    try {
      await connectGoogleAccount();
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportBackup = async () => {
    setBackupBusy('export');
    try {
      const result = await exportLocalBackup();
      setBackupFeedback({ ok: result.ok, message: result.message });
    } finally {
      setBackupBusy('idle');
    }
  };

  const handleImportFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input agar memilih ulang berkas yang sama tetap memicu onChange.
    event.target.value = '';
    if (!file) return;

    setBackupBusy('import');
    try {
      const result = await importLocalBackup(file);
      setBackupFeedback({ ok: result.ok, message: result.message });
    } finally {
      setBackupBusy('idle');
    }
  };

  const openPinDialog = (mode: 'enable' | 'change' | 'disable') => {
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
    setPinError(null);
    setPinDialogMode(mode);
  };

  const handleSubmitPinDialog = async () => {
    if (pinDialogMode === 'closed') return;

    if (pinDialogMode === 'change' || pinDialogMode === 'disable') {
      if (!/^\d{6}$/.test(currentPin)) {
        setPinError('Masukkan PIN saat ini (6 angka).');
        return;
      }
    }

    if (pinDialogMode === 'enable' || pinDialogMode === 'change') {
      if (!/^\d{6}$/.test(newPin)) {
        setPinError('PIN baru harus terdiri dari 6 angka.');
        return;
      }
      if (newPin !== confirmNewPin) {
        setPinError('Konfirmasi PIN baru tidak cocok.');
        return;
      }
    }

    setPinBusy(true);
    setPinError(null);
    try {
      if (pinDialogMode === 'enable') {
        await setupPin(newPin);
        setPinDialogMode('closed');
        return;
      }

      const res =
        pinDialogMode === 'change'
          ? await changePin(currentPin, newPin)
          : await disablePin(currentPin);
      if (!res.ok) {
        setPinError(res.errorMessage ?? 'Gagal memperbarui pengaturan PIN.');
        return;
      }
      setPinDialogMode('closed');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal memperbarui pengaturan PIN.');
    } finally {
      setPinBusy(false);
    }
  };

  const isDarkActive =
    themeMode === 'dark' ||
    (themeMode === 'system' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const activeThemeOption = THEME_OPTIONS.find((opt) => opt.id === themeMode) ?? THEME_OPTIONS[0];
  const activePaletteOption = PALETTE_OPTIONS.find((opt) => opt.id === palette) ?? PALETTE_OPTIONS[0];
  const activePaletteDots = isDarkActive ? activePaletteOption.dotsDark : activePaletteOption.dotsLight;

  const totalLocalNotes = catatanList.length + arsipList.length + sampahList.length;

  return (
    <div className="w-full min-w-0 space-y-4 max-w-2xl mx-auto">
      {/* Kartu identitas pengguna */}
      <section data-testid="profile-identity-card" className="soft-card w-full bg-[var(--accent-mint)] p-5 flex flex-col items-center text-center gap-3">
        <div className="flex flex-col items-center gap-3 min-w-0">
          <div className="w-20 h-20 rounded-full bg-[var(--sketch-paper)] text-primary ring-4 ring-[var(--sketch-paper)] shadow-[var(--elevation-card)] flex items-center justify-center shrink-0 overflow-hidden">
            {googlePhotoUrl ? (
              <img
                src={googlePhotoUrl}
                alt="Foto profil"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <MaterialIcon name="person" className="text-[32px]" />
            )}
          </div>
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-[20px] leading-[26px] font-extrabold text-on-surface truncate">
              {googleConnected && googleName ? googleName : 'Pengguna Mindnotes'}
            </h2>
            <p className="m3-body-medium text-on-surface-variant truncate">
              {googleConnected
                ? googleEmail || 'Terhubung ke Google Drive & Sheets'
                : `Penyimpanan lokal aktif · ${catatanList.length} catatan tersimpan`}
            </p>
          </div>
        </div>

        {pinEnabled && (
          <button
            type="button"
            onClick={lockApp}
            data-testid="profile-lock-app-button"
            className="h-10 px-5 rounded-full bg-[var(--sketch-paper)] text-on-surface text-[13px] font-bold inline-flex items-center justify-center gap-2 shadow-[var(--elevation-card)]"
          >
            <MaterialIcon name="lock" className="text-[19px]" />
            <span>Kunci sekarang</span>
          </button>
        )}
      </section>

      <MoodInsightsCard />

      {/* Section: Akun & Sinkronisasi */}
      <div className="space-y-2 pt-1">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Akun &amp; Sinkronisasi
        </h3>
        <section className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden">
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[var(--accent-mint)] text-primary flex items-center justify-center shrink-0">
                  <MaterialIcon name="cloud_done" className="text-[20px]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-on-surface">Google Drive &amp; Sheets</p>
                  <p className="text-[12px] text-on-surface-variant truncate">
                    {googleConnected ? syncMessage : 'Cadangkan & selaraskan catatan otomatis'}
                  </p>
                </div>
              </div>
              {spreadsheetId && (
                <span className="text-[11px] font-bold text-primary bg-primary-container/60 px-2.5 py-0.5 rounded-full shrink-0">
                  Aktif
                </span>
              )}
            </div>

            {accountError && (
              <p role="alert" className="rounded-2xl bg-error-container text-on-error-container px-3 py-2 text-[12px]">
                {accountError}
              </p>
            )}

            {!googleConnected ? (
              <div>
                <button
                  type="button"
                  disabled={isBusy || !isOnline}
                  onClick={() => void handleConnect()}
                  data-testid="profile-connect-google-button"
                  className="h-9 px-4 rounded-full bg-primary text-on-primary text-[13px] font-bold inline-flex items-center gap-1.5 m3-state disabled:opacity-45"
                >
                  <MaterialIcon name="login" className="text-[17px]" />
                  <span>{isBusy ? 'Menghubungkan…' : 'Masuk dengan Google'}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 w-full">
                <button
                  type="button"
                  disabled={syncStatus === 'menyinkron' || !isOnline}
                  onClick={() => void syncNow({ manual: true })}
                  title="Sinkronkan catatan sekarang"
                  data-testid="profile-manual-sync-button"
                  className="w-full h-9 px-2 rounded-full bg-primary text-on-primary text-[12px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap m3-state disabled:opacity-45"
                >
                  <MaterialIcon
                    name="sync"
                    className={`text-[15px] shrink-0 ${syncStatus === 'menyinkron' ? 'animate-spin' : ''}`}
                  />
                  <span className="truncate">{syncStatus === 'menyinkron' ? 'Menyinkron…' : 'Sinkronkan'}</span>
                </button>

                {/* Tombol Detail dinonaktifkan sementara agar baris aksi lebih ringkas
                <button
                  type="button"
                  onClick={() => setSyncDialogOpen(true)}
                  title={syncStatus === 'perlu-login' ? 'Perbarui sesi Google' : 'Detail sinkronisasi'}
                  data-testid="profile-sync-button"
                  className="h-8 px-2.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[11px] font-bold inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap m3-state"
                >
                  <MaterialIcon name="tune" className="text-[14px] text-primary" />
                  <span>{syncStatus === 'perlu-login' ? 'Sesi' : 'Detail'}</span>
                </button>
                */}

                <WeeklyRecapButton />

                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(true)}
                  title="Putuskan akun Google"
                  data-testid="profile-disconnect-google-button"
                  className="w-full h-9 px-2 rounded-full bg-error-container text-error text-[12px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap m3-state"
                >
                  <MaterialIcon name="logout" className="text-[15px] shrink-0" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>

          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[var(--accent-sky)] text-[var(--accent-teal-deep)] flex items-center justify-center shrink-0">
                  <MaterialIcon name="archive" className="text-[20px]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-on-surface">Cadangan Lokal (.json)</p>
                  <p className="text-[12px] text-on-surface-variant">
                    {totalLocalNotes} catatan lokal
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={backupBusy !== 'idle'}
                  onClick={() => void handleExportBackup()}
                  data-testid="profile-export-backup-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[12px] font-bold inline-flex items-center gap-1.5 m3-state disabled:opacity-45"
                >
                  <MaterialIcon name="download" className="text-[16px] text-primary" />
                  <span>{backupBusy === 'export' ? 'Menyiapkan…' : 'Ekspor'}</span>
                </button>

                <button
                  type="button"
                  disabled={backupBusy !== 'idle'}
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="profile-import-backup-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[12px] font-bold inline-flex items-center gap-1.5 m3-state disabled:opacity-45"
                >
                  <MaterialIcon name="upload_file" className="text-[16px] text-secondary" />
                  <span>{backupBusy === 'import' ? 'Memvalidasi…' : 'Impor'}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  aria-label="Pilih berkas cadangan JSON"
                  onChange={(event) => void handleImportFileChange(event)}
                />
              </div>
            </div>

            {backupFeedback && (
              <div
                role="status"
                className={`rounded-2xl px-3.5 py-2 flex items-start gap-2 text-[12px] ${
                  backupFeedback.ok
                    ? 'bg-primary-container/80 text-on-primary-container'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                <MaterialIcon
                  name={backupFeedback.ok ? 'check_circle' : 'error_outline'}
                  className="text-[17px] shrink-0 mt-0.5"
                />
                <span className="flex-1">{backupFeedback.message}</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Section: Tampilan */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Tampilan
        </h3>
        <section
          aria-label="Pengaturan tampilan"
          className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden"
        >
          {/* Tema & Palet Warna (membuka Bottom Sheet Tampilan) */}
          <button
            type="button"
            onClick={() => setAppearanceSheetOpen(true)}
            data-testid="profile-appearance-trigger"
            className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left m3-state hover:bg-[var(--sketch-soft)]/50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[var(--accent-pink)] text-[var(--accent-coral)] flex items-center justify-center shrink-0">
                <MaterialIcon name="palette" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Tampilan</p>
                <p className="text-[12px] text-on-surface-variant truncate">
                  {activeThemeOption.label} · {activePaletteOption.label}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="flex items-center gap-1" aria-hidden="true">
                {activePaletteDots.map((hex, idx) => (
                  <span
                    key={idx}
                    className="w-3.5 h-3.5 rounded-full border border-[var(--md-outline)] shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
              <MaterialIcon name="chevron_right" className="text-[20px] text-on-surface-variant" />
            </div>
          </button>

          {/* Skala UI & Ukuran Teks */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[var(--accent-mint)] text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="format_size" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Skala UI &amp; Ukuran Teks</p>
                <p className="text-[12px] text-on-surface-variant">
                  {getUiScaleOption(uiScale).description}
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Pilih skala tampilan dan ukuran teks"
              data-testid="profile-ui-scale-selector"
              className="grid grid-cols-3 gap-1 bg-[var(--sketch-soft)] p-1 rounded-full"
            >
              {UI_SCALE_OPTIONS.map((opt) => {
                const active = uiScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void setUiScale(opt.id)}
                    data-testid={`profile-ui-scale-${opt.id}-button`}
                    className={`h-9 px-2.5 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors m3-state ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <MaterialIcon name={opt.icon} className="text-[17px]" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Section: Kustomisasi Beranda */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Kustomisasi Beranda
        </h3>
        <section
          aria-label="Kustomisasi Beranda"
          className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden"
        >
          {/* Visibilitas Kartu Kalender */}
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[var(--accent-sky)] text-[var(--accent-teal-deep)] flex items-center justify-center shrink-0">
                <MaterialIcon name="calendar_month" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Jadwal Google Kalender</p>
                <p className="text-[12px] text-on-surface-variant">
                  {showCalendarCard ? 'Tampil di Beranda' : 'Disembunyikan'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={showCalendarCard}
              aria-label={
                showCalendarCard ? 'Sembunyikan kartu kalender' : 'Tampilkan kartu kalender'
              }
              data-testid="profile-calendar-toggle"
              onClick={() => void setShowCalendarCard(!showCalendarCard)}
              className={`relative w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                showCalendarCard ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  showCalendarCard ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Visibilitas Widget Kata Motivasi Harian */}
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[var(--accent-yellow-soft)] text-on-surface flex items-center justify-center shrink-0">
                <MaterialIcon name="auto_awesome" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Kata Motivasi Harian</p>
                <p className="text-[12px] text-on-surface-variant">
                  {showMotivationCard ? 'Tampil di Beranda' : 'Disembunyikan'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={showMotivationCard}
              aria-label={
                showMotivationCard ? 'Sembunyikan kata motivasi' : 'Tampilkan kata motivasi'
              }
              data-testid="profile-motivation-toggle"
              onClick={() => void setShowMotivationCard(!showMotivationCard)}
              className={`relative w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                showMotivationCard ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  showMotivationCard ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>
      </div>

      {/* Section: Keamanan */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Keamanan
        </h3>
        <section
          data-testid="profile-pin-security-card"
          className="soft-card w-full bg-[var(--sketch-paper)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name={pinEnabled ? 'lock' : 'lock_open'} className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Kunci Aplikasi (PIN)</p>
                <p className="text-[12px] text-on-surface-variant">
                  {pinEnabled
                    ? `Aktif · ${getAutoLockOption(autoLockTimeout).label}`
                    : 'Nonaktif · Buka tanpa PIN'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={pinEnabled}
              aria-label={pinEnabled ? 'Nonaktifkan Kunci PIN' : 'Aktifkan Kunci PIN'}
              data-testid="profile-pin-toggle"
              onClick={() => openPinDialog(pinEnabled ? 'disable' : 'enable')}
              className={`relative w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                pinEnabled ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  pinEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {pinEnabled && (
            <div className="space-y-2.5 pt-1">
              <div
                role="group"
                aria-label="Pilih durasi penguncian otomatis"
                data-testid="profile-autolock-selector"
                className="grid grid-cols-2 gap-1.5 bg-[var(--sketch-soft)] p-1.5 rounded-3xl"
              >
                {AUTO_LOCK_OPTIONS.map((opt) => {
                  const active = autoLockTimeout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => void setAutoLockTimeout(opt.id)}
                      data-testid={`profile-autolock-${opt.id}-button`}
                      className={`h-9 px-3 rounded-full text-[12px] font-bold transition-colors m3-state ${
                        active
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPinDialog('change')}
                  data-testid="profile-change-pin-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[12px] font-bold inline-flex items-center gap-1.5 m3-state"
                >
                  <MaterialIcon name="pin" className="text-[16px] text-primary" />
                  <span>Ganti PIN</span>
                </button>
                <button
                  type="button"
                  onClick={lockApp}
                  data-testid="profile-security-lock-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--accent-mint)] text-[var(--md-on-primary-container)] text-[12px] font-bold inline-flex items-center gap-1.5 m3-state"
                >
                  <MaterialIcon name="lock" className="text-[16px]" />
                  <span>Kunci sekarang</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Section: Data & Aplikasi */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Data &amp; Aplikasi
        </h3>
        <section
          aria-label="Data dan info aplikasi"
          className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden"
        >
          {/* Arsip */}
          <button
            type="button"
            onClick={openArsip}
            data-testid="profile-setting-arsip-button"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="archive" className="text-[20px]" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-extrabold text-on-surface">Arsip</span>
              <span className="block text-[12px] text-on-surface-variant">
                {arsipList.length === 0
                  ? 'Kosong'
                  : `${arsipList.length} catatan diarsipkan`}
              </span>
            </span>
            <MaterialIcon name="chevron_right" className="text-on-surface-variant shrink-0" />
          </button>

          {/* Sampah */}
          <button
            type="button"
            onClick={openSampah}
            data-testid="profile-setting-sampah-button"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-tertiary-container text-tertiary flex items-center justify-center shrink-0">
              <MaterialIcon name="delete_outline" className="text-[20px]" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-extrabold text-on-surface">Sampah</span>
              <span className="block text-[12px] text-on-surface-variant">
                {sampahList.length === 0
                  ? 'Kosong'
                  : `${sampahList.length} catatan di Sampah`}
              </span>
            </span>
            <MaterialIcon name="chevron_right" className="text-on-surface-variant shrink-0" />
          </button>

          {/* Tentang Mindnotes */}
          <div
            data-testid="profile-setting-tentang-aplikasi-button"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left"
          >
            <span className="w-9 h-9 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center shrink-0">
              <MaterialIcon name="info" className="text-[20px]" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-extrabold text-on-surface">Tentang Mindnotes</span>
              <span className="block text-[12px] text-on-surface-variant">
                Versi 0.6.0 · {catatanList.length} aktif · {arsipList.length} arsip
              </span>
            </span>
          </div>
        </section>
      </div>

      {/* Dialog konfirmasi keluar akun Google */}
      {confirmDisconnect && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 tablet:p-6 bg-scrim/30 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-dialog-title"
        >
          <div className="sketch-dialog w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-[var(--sketch-paper)] text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
            <h2 id="disconnect-dialog-title" className="m3-title-large font-semibold">
              Keluar dari akun Google?
            </h2>
            <p className="m3-body-medium text-on-surface-variant">
              Tindakan ini hanya memutuskan tautan sesi di perangkat ini. Catatan lokal maupun data
              di Google Drive dan Google Sheets tidak akan dihapus.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDisconnect(false)}
                data-testid="disconnect-cancel-button"
                className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDisconnect(false);
                  void disconnectGoogleAccount();
                }}
                data-testid="disconnect-confirm-button"
                className="m3-label-large bg-error-container text-on-error-container px-5 h-12 rounded-full m3-state"
              >
                Keluar akun
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Pengaturan PIN 6 angka (Aktifkan / Ganti / Nonaktifkan) */}
      {pinDialogMode !== 'closed' && (
        <div
          style={isKeyboardOpen ? { paddingBottom: keyboardHeight + 12 } : undefined}
          className="fixed inset-0 z-50 flex items-end tablet:items-center justify-center p-3 tablet:p-6 bg-scrim/30 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-dialog-title"
          data-testid="profile-pin-dialog"
        >
          <div
            style={{ maxHeight: Math.max(240, viewportHeight - 24) }}
            className="sketch-dialog w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl bg-[var(--sketch-paper)] text-on-surface p-5 tablet:p-6 shadow-[var(--elevation-dialog)] space-y-4"
          >
            <h2 id="pin-dialog-title" className="m3-title-large font-semibold">
              {pinDialogMode === 'enable'
                ? 'Aktifkan Kunci PIN'
                : pinDialogMode === 'disable'
                  ? 'Nonaktifkan Kunci PIN'
                  : 'Ganti PIN 6 angka'}
            </h2>
            <p className="m3-body-medium text-on-surface-variant">
              {pinDialogMode === 'enable'
                ? 'Buat PIN 6 angka untuk mengunci catatanmu saat aplikasi dibuka.'
                : pinDialogMode === 'disable'
                  ? 'Masukkan PIN saat ini untuk menonaktifkan kunci layar aplikasi.'
                  : 'Masukkan PIN saat ini lalu tentukan PIN 6 angka baru.'}
            </p>

            <div className="space-y-3">
              {(pinDialogMode === 'change' || pinDialogMode === 'disable') && (
                <label className="block space-y-1">
                  <span className="m3-label-medium text-on-surface-variant">PIN saat ini</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="current-password"
                    value={currentPin}
                    data-testid="pin-dialog-current-input"
                    onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full h-12 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </label>
              )}

              {(pinDialogMode === 'enable' || pinDialogMode === 'change') && (
                <>
                  <label className="block space-y-1">
                    <span className="m3-label-medium text-on-surface-variant">PIN baru (6 angka)</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={newPin}
                      data-testid="pin-dialog-new-input"
                      onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full h-12 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="m3-label-medium text-on-surface-variant">
                      Ulangi PIN baru
                    </span>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={confirmNewPin}
                      data-testid="pin-dialog-confirm-input"
                      onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                      onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full h-12 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </label>
                </>
              )}
            </div>

            {pinError && (
              <p role="alert" className="m3-body-medium bg-error-container text-on-error-container px-3.5 py-2 rounded-2xl">
                {pinError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={pinBusy}
                onClick={() => setPinDialogMode('closed')}
                data-testid="pin-dialog-cancel-button"
                className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={pinBusy}
                onClick={() => void handleSubmitPinDialog()}
                data-testid="pin-dialog-submit-button"
                className={`m3-label-large px-5 h-12 rounded-full m3-state disabled:opacity-45 ${
                  pinDialogMode === 'disable'
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-primary text-on-primary'
                }`}
              >
                {pinBusy
                  ? 'Menyimpan…'
                  : pinDialogMode === 'disable'
                    ? 'Nonaktifkan PIN'
                    : 'Simpan PIN'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet Pengaturan Tampilan (Tema & Palet Warna) */}
      {appearanceSheetOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 bg-scrim/25 transition-opacity"
              onClick={() => setAppearanceSheetOpen(false)}
              aria-hidden="true"
            />
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Pengaturan tema dan palet warna"
              data-testid="profile-appearance-sheet"
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-dialog)] border-t border-[var(--md-outline-variant)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[75dvh] overflow-y-auto overscroll-contain animate-panel-pop"
            >
              <div className="w-full max-w-[640px] mx-auto space-y-4">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                  <span aria-hidden="true" />
                  <h2 className="text-[15px] font-extrabold text-on-surface text-center">
                    Tampilan
                  </h2>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setAppearanceSheetOpen(false)}
                      aria-label="Tutup panel tampilan"
                      data-testid="profile-appearance-sheet-close"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] transition-colors"
                    >
                      <MaterialIcon name="check" className="text-[20px]" />
                    </button>
                  </div>
                </div>

                {/* Tema Tampilan */}
                <div className="space-y-2">
                  <p className="text-[12px] font-bold text-on-surface-variant px-0.5">
                    Tema Tampilan
                  </p>
                  <div
                    role="group"
                    aria-label="Pilih tema tampilan"
                    className="grid grid-cols-3 gap-1 bg-[var(--sketch-soft)] p-1 rounded-full"
                  >
                    {THEME_OPTIONS.map((opt) => {
                      const active = themeMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => void setThemeMode(opt.id)}
                          data-testid={`profile-theme-${opt.id}-button`}
                          className={`min-h-[40px] h-10 px-2.5 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors m3-state ${
                            active
                              ? 'bg-primary text-on-primary shadow-sm'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <MaterialIcon name={opt.icon} className="text-[17px]" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Palet Warna */}
                <div className="space-y-2">
                  <p className="text-[12px] font-bold text-on-surface-variant px-0.5">
                    Palet Warna
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Pilih nuansa palet warna"
                    data-testid="profile-palette-selector"
                    className="grid grid-cols-3 gap-2"
                  >
                    {PALETTE_OPTIONS.map((opt) => {
                      const active = palette === opt.id;
                      const dots = isDarkActive ? opt.dotsDark : opt.dotsLight;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPalette(opt.id)}
                          data-testid={`profile-palette-${opt.id}-button`}
                          className={`min-h-[48px] rounded-[14px] p-2 flex flex-col items-center justify-start gap-2 transition-all m3-state ${
                            active
                              ? 'border-2 border-[var(--md-primary)] bg-primary-container/25 text-on-surface font-bold shadow-sm'
                              : 'border border-transparent bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface hover:border-[var(--md-outline-variant)] font-semibold'
                          }`}
                        >
                          <span
                            className="w-full h-12 rounded-[8px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] flex items-center justify-center gap-1 px-1"
                            aria-hidden="true"
                          >
                            {dots.map((hex, idx) => (
                              <span
                                key={idx}
                                className="w-3.5 h-3.5 rounded-full border border-[var(--md-outline)] shrink-0"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          <span className="text-[11px] leading-tight text-center">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </>,
          document.body,
        )}
    </div>
  );
}
