import { MoodInsightsCard } from '../components/MoodInsightsCard';
import { WeeklyRecapButton } from '../components/WeeklyRecapButton';
import { useRef, useState, type ChangeEvent } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore, type ThemePreference } from '../stores/useAppStore';
import { AUTO_LOCK_OPTIONS, getAutoLockOption } from '../utils/pinLockPolicy';

const THEME_OPTIONS: ReadonlyArray<{ id: ThemePreference; label: string; icon: string }> = [
  { id: 'light', label: 'Terang', icon: 'light_mode' },
  { id: 'dark', label: 'Gelap', icon: 'dark_mode' },
  { id: 'system', label: 'Sistem', icon: 'contrast' },
];

export function ProfilPage() {
  const lockApp = useAppStore((s) => s.lockApp);
  const openSampah = useAppStore((s) => s.openSampah);
  const catatanList = useAppStore((s) => s.catatanList);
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

  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const disconnectGoogleAccount = useAppStore((s) => s.disconnectGoogleAccount);
  const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const exportLocalBackup = useAppStore((s) => s.exportLocalBackup);
  const importLocalBackup = useAppStore((s) => s.importLocalBackup);
  const pinEnabled = useAppStore((s) => s.pinEnabled);
  const autoLockTimeout = useAppStore((s) => s.autoLockTimeout);
  const setupPin = useAppStore((s) => s.setupPin);
  const changePin = useAppStore((s) => s.changePin);
  const disablePin = useAppStore((s) => s.disablePin);
  const setAutoLockTimeout = useAppStore((s) => s.setAutoLockTimeout);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [isBusy, setIsBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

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
    try {
      await connectGoogleAccount();
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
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

  const totalLocalNotes = catatanList.length + sampahList.length;

  const infoRows = [
    {
      icon: 'sync',
      badgeClass: 'bg-primary-container text-primary',
      title: 'Status sinkronisasi',
      subtitle: syncMessage,
      onClick: () => setSyncDialogOpen(true),
    },
    {
      icon: 'delete_outline',
      badgeClass: 'bg-tertiary-container text-tertiary',
      title: 'Sampah',
      subtitle:
        sampahList.length === 0
          ? 'Kosong · Tidak ada catatan terhapus'
          : `${sampahList.length} catatan di Sampah (dapat dipulihkan atau dibuang permanen)`,
      onClick: openSampah,
    },
    {
      icon: 'info',
      badgeClass: 'bg-surface-container text-on-surface-variant',
      title: 'Tentang aplikasi',
      subtitle: `Mindnotes · Versi 0.6.0 (${catatanList.length} catatan aktif, ${sampahList.length} di Sampah)`,
      onClick: () =>
        showSnackbar(
          'Mindnotes · Offline-first dengan sinkronisasi Google Drive & cadangan lokal JSON.',
        ),
    },
  ];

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

      {/* Kartu Akun Google & Drive */}
      <section className="soft-card w-full bg-[var(--sketch-paper)] p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-full bg-[var(--accent-mint)] text-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="account_circle" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-extrabold text-on-surface">Akun Google & Penyimpanan Drive</h3>
              <p className="m3-body-medium text-on-surface-variant truncate">
                {googleConnected
                  ? `Terhubung: ${googleEmail || 'Akun Google'} · Spreadsheet aktif`
                  : 'Belum terhubung ke Google Drive / Sheets'}
              </p>
            </div>
          </div>
        </div>

        {spreadsheetId && (
          <p className="text-[12px] font-semibold text-on-surface-variant bg-[var(--sketch-soft)] rounded-full px-4 py-2 truncate">
            ID Spreadsheet: {spreadsheetId}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-0.5">
          {!googleConnected ? (
            <button
              type="button"
              disabled={isBusy || !isOnline}
              onClick={() => void handleConnect()}
              data-testid="profile-connect-google-button"
              className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 m3-state disabled:opacity-45"
            >
              <MaterialIcon name="login" className="text-[18px]" />
              <span>{isBusy ? 'Menghubungkan…' : 'Masuk dengan Google'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setSyncDialogOpen(true)}
                data-testid="profile-sync-button"
                className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 m3-state"
              >
                <MaterialIcon name="sync" className="text-[18px]" />
                <span>
                  {syncStatus === 'perlu-login' ? 'Perbarui sesi & sinkron' : 'Kelola sinkronisasi'}
                </span>
              </button>

              <WeeklyRecapButton />

              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                data-testid="profile-disconnect-google-button"
                className="h-11 px-4 rounded-full bg-error-container text-error text-[13px] font-bold inline-flex items-center gap-2"
              >
                <MaterialIcon name="logout" className="text-[18px]" />
                <span>Keluar akun Google</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Kartu Ekspor & Impor Cadangan Lokal (.json) */}
      <section className="soft-card w-full bg-[var(--sketch-paper)] p-5 space-y-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-11 h-11 rounded-full bg-[var(--accent-sky)] text-[var(--accent-teal-deep)] flex items-center justify-center shrink-0">
            <MaterialIcon name="archive" />
          </span>
          <div className="min-w-0 space-y-1">
            <h3 className="text-[15px] font-extrabold text-on-surface">Cadangan Data Lokal (.json)</h3>
            <p className="m3-body-medium text-on-surface-variant">
              Simpan salinan seluruh {totalLocalNotes} catatan lokal (aktif &amp; Sampah) ke berkas{' '}
              <code>.json</code> atau pulihkan cadangan dengan aman ke database lokal dan antrean
              sinkronisasi Google.
            </p>
          </div>
        </div>

        {backupFeedback && (
          <div
            role="status"
            className={`rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 text-sm ${
              backupFeedback.ok
                ? 'bg-primary-container/80 text-on-primary-container'
                : 'bg-error-container text-on-error-container'
            }`}
          >
            <MaterialIcon
              name={backupFeedback.ok ? 'check_circle' : 'error_outline'}
              className="text-[19px] shrink-0 mt-0.5"
            />
            <span className="m3-body-medium flex-1">{backupFeedback.message}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-0.5">
          <button
            type="button"
            disabled={backupBusy !== 'idle'}
            onClick={() => void handleExportBackup()}
            data-testid="profile-export-backup-button"
            className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 m3-state disabled:opacity-45"
          >
            <MaterialIcon name="download" className="text-[18px]" />
            <span>{backupBusy === 'export' ? 'Menyiapkan…' : 'Ekspor Cadangan (.json)'}</span>
          </button>

          <button
            type="button"
            disabled={backupBusy !== 'idle'}
            onClick={() => fileInputRef.current?.click()}
            data-testid="profile-import-backup-button"
            className="h-11 px-5 rounded-full bg-[var(--sketch-soft)] text-on-surface m3-label-large inline-flex items-center gap-2 m3-state disabled:opacity-45"
          >
            <MaterialIcon name="upload_file" className="text-[18px] text-secondary" />
            <span>{backupBusy === 'import' ? 'Memvalidasi…' : 'Impor Cadangan'}</span>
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
      </section>

      {/* Kartu Pengaturan Tema Tampilan */}
      <section className="soft-card w-full bg-[var(--sketch-paper)] p-5 space-y-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-[var(--accent-pink)] text-[var(--accent-coral)] flex items-center justify-center shrink-0">
            <MaterialIcon name="palette" />
          </span>
          <div>
            <h3 className="text-[15px] font-extrabold text-on-surface">Tema tampilan</h3>
            <p className="m3-body-medium text-on-surface-variant">
              Terang, gelap, atau mengikuti perangkat.
            </p>
          </div>
        </div>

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
                className={`h-11 px-3 rounded-full m3-label-large inline-flex items-center justify-center gap-1.5 transition-colors m3-state ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name={opt.icon} className="text-[18px]" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Kartu Pengaturan Keamanan & Kunci PIN (Opsional + Durasi Auto-Lock) */}
      <section
        data-testid="profile-pin-security-card"
        className="soft-card w-full bg-[var(--sketch-paper)] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
              <MaterialIcon name={pinEnabled ? 'lock' : 'lock_open'} />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-extrabold text-on-surface">Kunci PIN 6 angka</h3>
              <p className="m3-body-medium text-on-surface-variant">
                {pinEnabled
                  ? `Aktif · ${getAutoLockOption(autoLockTimeout).label}${googleConnected ? ' · Tersinkron Google' : ''}`
                  : 'Nonaktif (opsional) · Buka Mindnotes langsung tanpa PIN'}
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
            className={`relative w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${
              pinEnabled ? 'bg-primary' : 'bg-surface-container-highest'
            }`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                pinEnabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {pinEnabled && (
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <p className="text-[12px] font-bold text-on-surface-variant">
                Kunci otomatis saat keluar dari aplikasi
              </p>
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
                      className={`h-10 px-3 rounded-full text-[13px] font-bold transition-colors m3-state ${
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
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => openPinDialog('change')}
                data-testid="profile-change-pin-button"
                className="h-10 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[13px] font-bold inline-flex items-center gap-1.5 m3-state"
              >
                <MaterialIcon name="pin" className="text-[18px] text-primary" />
                <span>Ganti PIN 6 angka</span>
              </button>
              <button
                type="button"
                onClick={lockApp}
                data-testid="profile-security-lock-button"
                className="h-10 px-4 rounded-full bg-[var(--accent-mint)] text-[var(--md-on-primary-container)] text-[13px] font-bold inline-flex items-center gap-1.5 m3-state"
              >
                <MaterialIcon name="lock" className="text-[18px]" />
                <span>Kunci sekarang</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Daftar baris pengaturan lainnya */}
      <section
        aria-label="Pengaturan dan status tahap"
        className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden"
      >
        {infoRows.map((row) => (
          <button
            key={row.title}
            type="button"
            onClick={row.onClick}
            data-testid={`profile-setting-${row.title.toLowerCase().replace(/\s+/g, '-')}-button`}
            className="w-full min-h-[64px] px-4 py-3 flex items-center gap-3.5 text-left hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <span
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${row.badgeClass}`}
            >
              <MaterialIcon name={row.icon} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-extrabold text-on-surface">{row.title}</span>
              <span className="block m3-body-medium text-on-surface-variant">{row.subtitle}</span>
            </span>
            <MaterialIcon name="chevron_right" className="text-on-surface-variant shrink-0" />
          </button>
        ))}
      </section>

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
    </div>
  );
}
