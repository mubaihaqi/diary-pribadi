import { useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { useAppStore } from '../stores/useAppStore';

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

  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const disconnectGoogleAccount = useAppStore((s) => s.disconnectGoogleAccount);
  const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [isBusy, setIsBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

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

  const infoRows = [
    {
      icon: 'sync',
      title: 'Status sinkronisasi',
      subtitle: syncMessage,
      onClick: () => setSyncDialogOpen(true),
    },
    {
      icon: 'delete_outline',
      title: 'Sampah',
      subtitle:
        sampahList.length === 0
          ? 'Kosong · Tidak ada catatan terhapus'
          : `${sampahList.length} catatan di Sampah (dapat dipulihkan)`,
      onClick: openSampah,
    },
    {
      icon: 'palette',
      title: 'Tema tampilan',
      subtitle: 'Gelap pastel (default) · Pilihan tema lengkap hadir di Tahap 6',
      onClick: () => showSnackbar('Pengaturan tema lengkap akan hadir pada Tahap 6.'),
    },
    {
      icon: 'lock',
      title: 'Kunci PIN 6 angka',
      subtitle: googleConnected
        ? 'Tersinkron dengan akun Google · Auto-lock 5 menit'
        : 'Aktif lokal · Auto-lock 5 menit di latar belakang',
      onClick: () => showSnackbar('Ganti & Lupa PIN via Google akan hadir pada Tahap 6.'),
    },
    {
      icon: 'event',
      title: 'Jadwal Google Calendar',
      subtitle: 'Hadir di Tahap 6 (baca saja acara hari ini & besok)',
      onClick: () => showSnackbar('Jadwal Google Calendar akan hadir pada Tahap 6.'),
    },
    {
      icon: 'archive',
      title: 'Ekspor & impor cadangan',
      subtitle: 'Hadir di Tahap 6 (ZIP berisi JSON, Markdown, dan lampiran)',
      onClick: () => showSnackbar('Ekspor & impor cadangan ZIP akan hadir pada Tahap 6.'),
    },
    {
      icon: 'info',
      title: 'Tentang aplikasi',
      subtitle: `Diary Pribadi · Versi 0.3.0 (Tahap 3 — ${catatanList.length} catatan aktif)`,
      onClick: () => showSnackbar('Diary Pribadi · Tahap 3 (Login Google & Sinkronisasi).'),
    },
  ];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Kartu identitas pengguna */}
      <section className="rounded-lg bg-surface-container-high p-5 flex flex-col tablet:flex-row tablet:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 overflow-hidden">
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
            <h2 className="m3-title-medium text-on-surface truncate">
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
          className="h-12 px-5 rounded-full bg-secondary-container text-on-secondary-container m3-label-large inline-flex items-center justify-center gap-2 shrink-0 m3-state"
        >
          <MaterialIcon name="lock" className="text-[20px]" />
          <span>Kunci sekarang</span>
        </button>
      </section>

      {/* Kartu Akun Google & Drive */}
      <section className="rounded-lg bg-surface-container-low border border-outline-variant/40 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-surface-container-high text-primary flex items-center justify-center shrink-0">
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
          <p className="m3-label-medium text-on-surface-variant break-all px-1">
            ID Spreadsheet: {spreadsheetId}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {!googleConnected ? (
            <button
              type="button"
              disabled={isBusy || !isOnline}
              onClick={() => void handleConnect()}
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
                className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 m3-state"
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

      {/* Daftar baris pengaturan */}
      <section
        aria-label="Pengaturan dan status tahap"
        className="rounded-lg bg-surface-container-low divide-y divide-outline-variant/40 overflow-hidden"
      >
        {infoRows.map((row) => (
          <button
            key={row.title}
            type="button"
            onClick={row.onClick}
            className="w-full min-h-[64px] px-4 py-3 flex items-center gap-4 text-left m3-state"
          >
            <span className="w-10 h-10 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center shrink-0">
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

      {confirmDisconnect && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-dialog-title"
        >
          <div className="w-full max-w-sm rounded-xl bg-surface-container-high text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
            <h2 id="disconnect-dialog-title" className="m3-title-large">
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
    </div>
  );
}
