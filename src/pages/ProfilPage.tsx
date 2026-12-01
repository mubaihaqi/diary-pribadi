import { MaterialIcon } from '../components/MaterialIcon';
import { useAppStore } from '../stores/useAppStore';

export function ProfilPage() {
  const lockApp = useAppStore((s) => s.lockApp);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const infoRows = [
    {
      icon: 'palette',
      title: 'Tema tampilan',
      subtitle: 'Gelap pastel (default) · Pilihan tema lengkap hadir di Tahap 6',
    },
    {
      icon: 'lock',
      title: 'Kunci PIN 6 angka',
      subtitle: 'Aktif · Auto-lock setelah 5 menit di latar belakang',
    },
    {
      icon: 'account_circle',
      title: 'Akun Google & sinkronisasi',
      subtitle: 'Belum terhubung · Integrasi Google Drive & Sheets hadir di Tahap 3',
    },
    {
      icon: 'event',
      title: 'Jadwal Google Calendar',
      subtitle: 'Hadir di Tahap 6 (baca saja acara hari ini & besok)',
    },
    {
      icon: 'archive',
      title: 'Ekspor & impor cadangan',
      subtitle: 'Hadir di Tahap 6 (ZIP berisi JSON, Markdown, dan lampiran)',
    },
    {
      icon: 'info',
      title: 'Tentang aplikasi',
      subtitle: 'Diary Pribadi · Versi 0.1.0 (Tahap 1 — Fondasi)',
    },
  ];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Kartu identitas awal */}
      <section className="rounded-lg bg-surface-container-high p-5 flex flex-col tablet:flex-row tablet:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <MaterialIcon name="person" className="text-[32px]" />
          </div>
          <div className="space-y-0.5">
            <h2 className="m3-title-medium text-on-surface">Pengguna Diary Pribadi</h2>
            <p className="m3-body-medium text-on-surface-variant">
              Penyimpanan lokal aktif · Mode offline-first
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

      {/* Daftar baris pengaturan kerangka */}
      <section
        aria-label="Pengaturan dan status tahap"
        className="rounded-lg bg-surface-container-low divide-y divide-outline-variant/40 overflow-hidden"
      >
        {infoRows.map((row) => (
          <button
            key={row.title}
            type="button"
            onClick={() => showSnackbar(`${row.title}: ${row.subtitle}`)}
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
    </div>
  );
}
