import { useRef, useState, type ChangeEvent } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { useAppStore, type ThemePreference } from '../stores/useAppStore';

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
  const changePin = useAppStore((s) => s.changePin);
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

  // State Dialog Ganti PIN
  const [pinDialogOpen, setPinDialogOpen] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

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

  const openChangePinDialog = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
    setPinError(null);
    setPinDialogOpen(true);
  };

  const handleSubmitChangePin = async () => {
    if (!/^\d{6}$/.test(currentPin)) {
      setPinError('Masukkan PIN saat ini (6 angka).');
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      setPinError('PIN baru harus terdiri dari 6 angka.');
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinError('Konfirmasi PIN baru tidak cocok.');
      return;
    }

    setPinBusy(true);
    setPinError(null);
    try {
      const res = await changePin(currentPin, newPin);
      if (!res.ok) {
        setPinError(res.errorMessage ?? 'Gagal mengubah PIN.');
        return;
      }
      setPinDialogOpen(false);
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
      icon: 'lock',
      badgeClass: 'bg-primary-container text-primary',
      title: 'Ganti PIN 6 angka',
      subtitle: googleConnected
        ? 'Tersinkron dengan akun Google · Auto-lock 5 menit di latar belakang'
        : 'Aktif lokal · Auto-lock 5 menit di latar belakang',
      onClick: openChangePinDialog,
    },
    {
      icon: 'info',
      badgeClass: 'bg-surface-container text-on-surface-variant',
      title: 'Tentang aplikasi',
      subtitle: `Diary Pribadi · Versi 0.6.0 (${catatanList.length} catatan aktif, ${sampahList.length} di Sampah)`,
      onClick: () =>
        showSnackbar(
          'Diary Pribadi · Offline-first dengan sinkronisasi Google Drive & cadangan lokal JSON.',
        ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-5 max-w-2xl mx-auto">
      {/* Kartu identitas pengguna */}
      <section className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] p-5 flex flex-col tablet:flex-row tablet:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-full bg-primary-container text-primary ring-2 ring-primary/15 flex items-center justify-center shrink-0 overflow-hidden">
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
            <h2 className="text-[18px] leading-[24px] font-semibold text-on-surface truncate">
              {googleConnected && googleName ? googleName : 'Pengguna Diary Pribadi'}
            </h2>
            <p className="m3-body-medium text-on-surface-variant truncate">
              {googleConnected
                ? googleEmail || 'Terhubung ke Google Drive & Sheets'
                : `Penyimpanan lokal aktif · ${catatanList.length} catatan tersimpan`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={lockApp}
          className="h-11 px-5 rounded-full bg-primary-container text-on-primary-container m3-label-large inline-flex items-center justify-center gap-2 shrink-0 self-end tablet:self-auto m3-state"
        >
          <MaterialIcon name="lock" className="text-[19px]" />
          <span>Kunci sekarang</span>
        </button>
      </section>

      {/* Kartu Akun Google & Drive */}
      <section className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-primary-container text-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="account_circle" />
            </span>
            <div className="min-w-0">
              <h3 className="m3-title-small text-on-surface">Akun Google & Penyimpanan Drive</h3>
              <p className="m3-body-medium text-on-surface-variant truncate">
                {googleConnected
                  ? `Terhubung: ${googleEmail || 'Akun Google'} · Spreadsheet aktif`
                  : 'Belum terhubung ke Google Drive / Sheets'}
              </p>
            </div>
          </div>
        </div>

        {spreadsheetId && (
          <p className="m3-label-medium text-on-surface-variant bg-surface-container rounded-2xl px-3.5 py-2 break-all">
            ID Spreadsheet: {spreadsheetId}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-0.5">
          {!googleConnected ? (
            <button
              type="button"
              disabled={isBusy || !isOnline}
              onClick={() => void handleConnect()}
              className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 shadow-sm m3-state disabled:opacity-45"
            >
              <MaterialIcon name="login" className="text-[18px]" />
              <span>{isBusy ? 'Menghubungkan…' : 'Masuk dengan Google'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setSyncDialogOpen(true)}
                className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 shadow-sm m3-state"
              >
                <MaterialIcon name="sync" className="text-[18px]" />
                <span>
                  {syncStatus === 'perlu-login' ? 'Perbarui sesi & sinkron' : 'Kelola sinkronisasi'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                className="h-11 px-5 rounded-full border border-outline text-error m3-label-large inline-flex items-center gap-2 m3-state"
              >
                <MaterialIcon name="logout" className="text-[18px]" />
                <span>Keluar akun Google</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Kartu Ekspor & Impor Cadangan Lokal (.json) */}
      <section className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] p-5 space-y-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-11 h-11 rounded-2xl bg-secondary-container text-secondary flex items-center justify-center shrink-0">
            <MaterialIcon name="archive" />
          </span>
          <div className="min-w-0 space-y-1">
            <h3 className="m3-title-small text-on-surface">Cadangan Data Lokal (.json)</h3>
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
            className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 shadow-sm m3-state disabled:opacity-45"
          >
            <MaterialIcon name="download" className="text-[18px]" />
            <span>{backupBusy === 'export' ? 'Menyiapkan…' : 'Ekspor Cadangan (.json)'}</span>
          </button>

          <button
            type="button"
            disabled={backupBusy !== 'idle'}
            onClick={() => fileInputRef.current?.click()}
            className="h-11 px-5 rounded-full bg-surface-container border border-outline-variant/80 text-on-surface m3-label-large inline-flex items-center gap-2 m3-state disabled:opacity-45"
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
      <section className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] p-5 space-y-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-tertiary-container text-tertiary flex items-center justify-center shrink-0">
            <MaterialIcon name="palette" />
          </span>
          <div>
            <h3 className="m3-title-small text-on-surface">Tema tampilan</h3>
            <p className="m3-body-medium text-on-surface-variant">
              Pilih tampilan terang ceria, gelap pastel, atau mengikuti perangkat.
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Pilih tema tampilan"
          className="grid grid-cols-3 gap-2 bg-surface-container p-1.5 rounded-full"
        >
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => void setThemeMode(opt.id)}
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

      {/* Daftar baris pengaturan lainnya */}
      <section
        aria-label="Pengaturan dan status tahap"
        className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] divide-y divide-outline-variant/60 overflow-hidden"
      >
        {infoRows.map((row) => (
          <button
            key={row.title}
            type="button"
            onClick={row.onClick}
            className="w-full min-h-[68px] px-4 py-3.5 flex items-center gap-3.5 text-left m3-state"
          >
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${row.badgeClass}`}
            >
              <MaterialIcon name={row.icon} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block m3-title-small text-on-surface">{row.title}</span>
              <span className="block m3-body-medium text-on-surface-variant">{row.subtitle}</span>
            </span>
            <MaterialIcon name="chevron_right" className="text-on-surface-variant shrink-0" />
          </button>
        ))}
      </section>

      {/* Dialog konfirmasi keluar akun Google */}
      {confirmDisconnect && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-scrim/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-dialog-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-surface-container-lowest border border-outline-variant text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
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
                className="m3-label-large bg-error-container text-on-error-container px-5 h-12 rounded-full m3-state"
              >
                Keluar akun
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Ganti PIN 6 angka */}
      {pinDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-scrim/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-pin-dialog-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-surface-container-lowest border border-outline-variant text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
            <h2 id="change-pin-dialog-title" className="m3-title-large font-semibold">
              Ganti PIN 6 angka
            </h2>
            <p className="m3-body-medium text-on-surface-variant">
              Masukkan PIN saat ini lalu tentukan PIN 6 angka baru.
            </p>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="m3-label-medium text-on-surface-variant">PIN saat ini</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="current-password"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className="w-full h-12 px-4 rounded-2xl bg-surface-container border border-outline-variant text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:border-primary"
                />
              </label>

              <label className="block space-y-1">
                <span className="m3-label-medium text-on-surface-variant">PIN baru (6 angka)</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="new-password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className="w-full h-12 px-4 rounded-2xl bg-surface-container border border-outline-variant text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:border-primary"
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
                  onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className="w-full h-12 px-4 rounded-2xl bg-surface-container border border-outline-variant text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:border-primary"
                />
              </label>
            </div>

            {pinError && (
              <p className="m3-body-medium bg-error-container text-on-error-container px-3.5 py-2 rounded-2xl">
                {pinError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={pinBusy}
                onClick={() => setPinDialogOpen(false)}
                className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={pinBusy}
                onClick={() => void handleSubmitChangePin()}
                className="m3-label-large bg-primary text-on-primary px-5 h-12 rounded-full m3-state disabled:opacity-45"
              >
                {pinBusy ? 'Menyimpan…' : 'Simpan PIN'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
