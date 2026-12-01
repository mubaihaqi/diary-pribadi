import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppStore, type TabUtama } from '../stores/useAppStore';
import { MaterialIcon } from './MaterialIcon';

interface AppShellProps {
  children: ReactNode;
}

const NAV_ITEMS: ReadonlyArray<{ id: TabUtama; label: string; icon: string }> = [
  { id: 'beranda', label: 'Beranda', icon: 'home' },
  { id: 'profil', label: 'Profil', icon: 'person' },
];

export function AppShell({ children }: AppShellProps) {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const isOnline = useAppStore((s) => s.isOnline);
  const snackbarMessage = useAppStore((s) => s.snackbarMessage);
  const showSnackbar = useAppStore((s) => s.showSnackbar);
  const dismissSnackbar = useAppStore((s) => s.dismissSnackbar);

  const [isScrolled, setIsScrolled] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!snackbarMessage) return undefined;
    const timer = window.setTimeout(() => {
      dismissSnackbar();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [snackbarMessage, dismissSnackbar]);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 4);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleTambahCatatan = () => {
    showSnackbar('Editor catatan akan hadir pada Tahap 2.');
  };

  const handleCariCatatan = () => {
    showSnackbar('Pencarian catatan akan hadir pada Tahap 2.');
  };

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex">
      {/* Navigation Rail untuk tablet (>= 600px) sesuai DESAIN.md */}
      <aside
        className="hidden tablet:flex flex-col items-center w-20 shrink-0 bg-surface-container border-r border-outline-variant/40 py-4 gap-6 sticky top-0 h-dvh z-30"
        aria-label="Navigasi utama tablet"
      >
        <button
          type="button"
          onClick={handleTambahCatatan}
          aria-label="Buat catatan baru"
          className="w-14 h-14 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shadow-[var(--elevation-fab)] m3-state"
        >
          <MaterialIcon name="add" />
        </button>

        <nav className="flex flex-col items-center gap-3 w-full px-2">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className="w-full min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-md py-1"
              >
                <span
                  className={`w-14 h-8 rounded-full flex items-center justify-center transition-colors m3-state ${
                    active
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface-variant'
                  }`}
                >
                  <MaterialIcon name={item.icon} filled={active} />
                </span>
                <span
                  className={`m3-label-medium ${
                    active ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Area konten utama */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Bar (64px) */}
        <header
          className={`sticky top-0 z-20 h-16 px-4 tablet:px-6 flex items-center justify-between transition-colors duration-200 ${
            isScrolled ? 'bg-surface-container' : 'bg-surface'
          }`}
        >
          <div className="flex items-center gap-3">
            <h1 className="m3-title-large text-on-surface">
              {activeTab === 'beranda' ? 'Diary Pribadi' : 'Profil'}
            </h1>
          </div>

          <div className="flex items-center gap-1">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full m3-label-medium ${
                isOnline
                  ? 'bg-surface-container-high text-ok'
                  : 'bg-surface-container-high text-warn'
              }`}
              title={isOnline ? 'Perangkat terhubung internet (penyimpanan lokal aktif)' : 'Mode offline aktif'}
            >
              <MaterialIcon name={isOnline ? 'cloud_done' : 'cloud_off'} className="text-[16px]" />
              <span>{isOnline ? 'Lokal siap' : 'Offline'}</span>
            </span>

            {activeTab === 'beranda' && (
              <button
                type="button"
                onClick={handleCariCatatan}
                aria-label="Cari catatan"
                className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface-variant m3-state"
              >
                <MaterialIcon name="search" />
              </button>
            )}
          </div>
        </header>

        {/* Pita offline di bawah top app bar sesuai DESAIN.md */}
        {!isOnline && (
          <div
            role="status"
            className="bg-tertiary-container text-on-tertiary-container px-4 tablet:px-6 py-2.5 flex items-center gap-2 m3-body-medium"
          >
            <MaterialIcon name="wifi_off" className="text-[18px] shrink-0" />
            <span>Kamu sedang offline. Catatan tetap tersimpan dan akan disinkron nanti.</span>
          </div>
        )}

        <main
          ref={scrollContainerRef}
          className="flex-1 w-full max-w-[1040px] mx-auto px-4 tablet:px-6 pt-2 pb-28 tablet:pb-10 animate-fade-through"
        >
          {children}
        </main>
      </div>

      {/* FAB untuk HP (< 600px) hanya pada Beranda */}
      {activeTab === 'beranda' && (
        <button
          type="button"
          onClick={handleTambahCatatan}
          aria-label="Buat catatan baru"
          className="tablet:hidden fixed right-4 bottom-24 z-30 w-14 h-14 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shadow-[var(--elevation-fab)] m3-state"
        >
          <MaterialIcon name="add" />
        </button>
      )}

      {/* Navigation Bar untuk HP (< 600px) */}
      <nav
        aria-label="Navigasi utama"
        className="tablet:hidden fixed bottom-0 inset-x-0 z-30 h-20 bg-surface-container border-t border-outline-variant/40 flex items-center justify-around px-4"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className="flex-1 min-h-[56px] flex flex-col items-center justify-center gap-1"
            >
              <span
                className={`w-16 h-8 rounded-full flex items-center justify-center transition-colors m3-state ${
                  active
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant'
                }`}
              >
                <MaterialIcon name={item.icon} filled={active} />
              </span>
              <span
                className={`m3-label-medium ${
                  active ? 'text-on-surface' : 'text-on-surface-variant'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Snackbar M3 */}
      {snackbarMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 right-4 tablet:left-auto tablet:right-6 tablet:max-w-md bottom-24 tablet:bottom-6 z-40 rounded-md bg-inverse-surface text-inverse-on-surface px-4 py-3 shadow-[var(--elevation-dialog)] flex items-center justify-between gap-3"
        >
          <span className="m3-body-medium">{snackbarMessage}</span>
          <button
            type="button"
            onClick={dismissSnackbar}
            className="m3-label-large text-inverse-primary px-2 py-1 min-h-[40px] rounded-full shrink-0"
          >
            Tutup
          </button>
        </div>
      )}
    </div>
  );
}
