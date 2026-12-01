import { useEffect, useState, type ReactNode } from 'react';
import { useAppStore, type TabUtama } from '../stores/useAppStore';
import { MaterialIcon } from './MaterialIcon';
import { SyncStatusPill } from './SyncStatusPill';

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
  const openNewCatatan = useAppStore((s) => s.openNewCatatan);
  const openSearch = useAppStore((s) => s.openSearch);

  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 4);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-surface text-on-surface flex">
      {/* Navigation Rail untuk tablet (>= 600px) */}
      <aside
        className="hidden tablet:flex flex-col items-center w-20 shrink-0 bg-surface-container-lowest border-r border-outline-variant/80 py-5 gap-6 sticky top-0 h-dvh z-30"
        aria-label="Navigasi utama tablet"
      >
        <button
          type="button"
          onClick={() => openNewCatatan()}
          aria-label="Buat catatan baru"
          className="w-14 h-14 rounded-2xl bg-primary text-on-primary flex items-center justify-center shadow-[var(--elevation-fab)] m3-state"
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
                      ? 'bg-primary-container text-primary'
                      : 'text-on-surface-variant'
                  }`}
                >
                  <MaterialIcon name={item.icon} filled={active} />
                </span>
                <span
                  className={`m3-label-medium ${
                    active ? 'text-primary font-medium' : 'text-on-surface-variant'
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
      <div className="flex-1 w-full min-w-0 flex flex-col">
        {/* Top App Bar (64px) */}
        <header
          className={`sticky top-0 z-20 h-16 w-full transition-all duration-200 ${
            isScrolled
              ? 'bg-surface-container-lowest/95 backdrop-blur-md border-b border-outline-variant/70 shadow-sm'
              : 'bg-surface/90 backdrop-blur-md'
          }`}
        >
          <div className="w-full max-w-[1040px] h-full mx-auto px-4 tablet:px-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="menu_book" filled className="text-[20px]" />
              </span>
              <h1 className="text-[20px] leading-[26px] tablet:text-[22px] tablet:leading-[28px] font-semibold tracking-tight text-on-surface whitespace-nowrap truncate">
                {activeTab === 'beranda' ? 'Diary Pribadi' : 'Profil'}
              </h1>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <SyncStatusPill />

              {activeTab === 'beranda' && (
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label="Cari catatan"
                  className="w-11 h-11 rounded-full bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] flex items-center justify-center text-on-surface shrink-0 m3-state"
                >
                  <MaterialIcon name="search" className="text-[22px]" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Pita offline di bawah top app bar */}
        {!isOnline && (
          <div
            role="status"
            className="w-full bg-tertiary-container text-on-tertiary-container border-b border-outline-variant/60"
          >
            <div className="w-full max-w-[1040px] mx-auto px-4 tablet:px-6 py-2.5 flex items-center gap-2 m3-body-medium">
              <MaterialIcon name="wifi_off" className="text-[18px] shrink-0" />
              <span>Kamu sedang offline. Catatan tetap tersimpan dan akan disinkron nanti.</span>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 tablet:px-6 pt-3 pb-28 tablet:pb-10 animate-fade-through">
          {children}
        </main>
      </div>

      {/* FAB untuk HP (< 600px) hanya pada Beranda */}
      {activeTab === 'beranda' && (
        <button
          type="button"
          onClick={() => openNewCatatan()}
          aria-label="Buat catatan baru"
          className="tablet:hidden !fixed right-4 bottom-24 z-30 w-14 h-14 rounded-2xl bg-primary text-on-primary flex items-center justify-center shadow-[var(--elevation-fab)] m3-state"
        >
          <MaterialIcon name="add" />
        </button>
      )}

      {/* Navigation Bar untuk HP (< 600px) */}
      <nav
        aria-label="Navigasi utama"
        className="tablet:hidden fixed bottom-0 inset-x-0 z-30 h-20 w-full bg-surface-container-lowest/95 backdrop-blur-md border-t border-outline-variant/80 shadow-[0_-4px_20px_rgb(26_38_37_/_0.05)] flex items-center justify-around px-4"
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
                    ? 'bg-primary-container text-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                <MaterialIcon name={item.icon} filled={active} />
              </span>
              <span
                className={`m3-label-medium ${
                  active ? 'text-primary font-medium' : 'text-on-surface-variant'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
