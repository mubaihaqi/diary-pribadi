import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useIsTabletUp } from '../hooks/useIsTabletUp';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore } from '../stores/useAppStore';
import { MaterialIcon } from './MaterialIcon';
import { PhotoBackgroundLayers } from './PhotoBackgroundLayers';

interface AppShellProps {
  children: ReactNode;
  supportingPane?: ReactNode;
  supportingPaneKey?: 'search' | 'profil' | null;
  supportingPaneTitle?: string;
  supportingPaneTestId?: string;
}

type NavId = 'beranda' | 'cari' | 'profil';

const NAV_ITEMS: ReadonlyArray<{ id: NavId; label: string; icon: string }> = [
  { id: 'beranda', label: 'Beranda', icon: 'home' },
  { id: 'cari', label: 'Cari', icon: 'search' },
  { id: 'profil', label: 'Profil', icon: 'person' },
];

export function AppShell({
  children,
  supportingPane,
  supportingPaneKey,
  supportingPaneTitle,
  supportingPaneTestId,
}: AppShellProps) {
  const activeTab = useAppStore((s) => s.activeTab);
  const activeScreen = useAppStore((s) => s.activeScreen);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const isOnline = useAppStore((s) => s.isOnline);
  const openNewCatatan = useAppStore((s) => s.openNewCatatan);
  const openSearch = useAppStore((s) => s.openSearch);
  const googlePhotoUrl = useAppStore((s) => s.googlePhotoUrl);
  const homeBackground = useAppStore((s) => s.homeBackground);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const outboxCount = useAppStore((s) => s.outboxCount);
  const isTabletUp = useIsTabletUp();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isNavHidden, setIsNavHidden] = useState(false);
  const [exitingPane, setExitingPane] = useState<ReactNode>(null);
  const [mainSettlePhase, setMainSettlePhase] = useState<'idle' | 'in' | 'out'>('idle');
  const lastScrollYRef = useRef(0);
  const prevPaneRef = useRef<ReactNode>(null);
  const prevOpenRef = useRef(Boolean(supportingPane));
  const { isKeyboardOpen } = useVisualViewport();

  const syncRing = ((): {
    label: string;
    ringStyle: CSSProperties;
    spin: boolean;
    pulse: boolean;
  } => {
    if (!isOnline) {
      return {
        label: outboxCount > 0 ? `Offline (${outboxCount} antrean)` : 'Offline',
        ringStyle: { background: 'var(--md-warn)' },
        spin: false,
        pulse: false,
      };
    }

    switch (syncStatus) {
      case 'tersinkron':
        return {
          label: 'Tersinkron ke Google',
          ringStyle: { background: 'var(--md-primary)' },
          spin: false,
          pulse: false,
        };
      case 'menyinkron':
        return {
          label: 'Menyinkronkan…',
          ringStyle: {
            background:
              'conic-gradient(from 0deg, var(--md-primary), var(--accent-yellow), transparent 65%, var(--md-primary))',
          },
          spin: true,
          pulse: false,
        };
      case 'menunggu':
        return {
          label: outboxCount > 0 ? `Menunggu sinkron (${outboxCount})` : 'Menunggu sinkron',
          ringStyle: { background: 'var(--accent-yellow)' },
          spin: false,
          pulse: true,
        };
      case 'perlu-login':
        return {
          label: 'Sesi Google perlu diperbarui',
          ringStyle: { background: 'var(--accent-coral)' },
          spin: false,
          pulse: true,
        };
      case 'gagal':
        return {
          label: 'Sinkronisasi gagal',
          ringStyle: { background: 'var(--md-fail)' },
          spin: false,
          pulse: false,
        };
      default:
        return {
          label: 'Penyimpanan lokal',
          ringStyle: { background: 'var(--md-outline)' },
          spin: false,
          pulse: false,
        };
    }
  })();

  useEffect(() => {
    lastScrollYRef.current = typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0;

    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      setIsScrolled(currentY > 4);

      if (currentY <= 24) {
        setIsNavHidden(false);
        lastScrollYRef.current = currentY;
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (delta >= 8) {
        setIsNavHidden(true);
        lastScrollYRef.current = currentY;
      } else if (delta <= -6) {
        setIsNavHidden(false);
        lastScrollYRef.current = currentY;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setIsNavHidden(false);
  }, [activeTab]);

  useLayoutEffect(() => {
    const isOpen = Boolean(supportingPane);
    const prevOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (supportingPane) {
      prevPaneRef.current = supportingPane;
      setExitingPane(null);
    }

    if (prevOpen === isOpen) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setExitingPane(null);
      setMainSettlePhase('idle');
      if (!isOpen) prevPaneRef.current = null;
      return undefined;
    }

    setMainSettlePhase(isOpen ? 'in' : 'out');
    if (!isOpen && prevPaneRef.current) {
      setExitingPane(prevPaneRef.current);
    }

    const timer = window.setTimeout(() => {
      setExitingPane(null);
      setMainSettlePhase('idle');
      if (!isOpen) prevPaneRef.current = null;
    }, 230);

    return () => window.clearTimeout(timer);
  }, [supportingPane]);

  const currentNavId: NavId = activeScreen.name === 'search' ? 'cari' : activeTab;
  const showBerandaBackground =
    Boolean(homeBackground.imageDataUrl) &&
    (isTabletUp || (activeScreen.name === 'main' && activeTab === 'beranda'));

  const handleNav = (id: NavId) => {
    if (id === 'cari') openSearch();
    else setActiveTab(id);
  };

  return (
    <div className="sketch-page relative min-h-dvh w-full max-w-full overflow-x-clip text-on-surface flex">
      {showBerandaBackground && (
        <PhotoBackgroundLayers
          background={homeBackground}
          mode="beranda"
          testId="beranda-photo-bg"
          className="fixed inset-0 z-0"
        />
      )}

      {/* Rail navigasi kaca untuk tablet (>= 600px) */}
      <aside
        className="hidden tablet:flex flex-col items-center w-24 shrink-0 py-5 gap-6 sticky top-0 h-dvh z-30"
        aria-label="Navigasi utama tablet"
      >
        <div className="glass shadow-[var(--elevation-card)] rounded-full py-3 px-2 flex flex-col items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const active = item.id === currentNavId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                data-testid={`tablet-nav-${item.id}-button`}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors duration-200 ${
                  active ? 'bg-primary text-on-primary shadow-[var(--elevation-fab)]' : 'text-on-surface-variant hover:bg-[var(--sketch-soft)]'
                }`}
              >
                <MaterialIcon name={item.icon} filled={active} />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => openNewCatatan()}
          aria-label="Buat catatan baru"
          data-testid="tablet-create-note-button"
          className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-[var(--elevation-fab)] m3-state"
        >
          <MaterialIcon name="add" className="text-[28px]" />
        </button>
      </aside>

      <div className="relative z-10 flex-1 w-full min-w-0 flex flex-col">
        {/* Header kaca: ikon & nama app · status sinkron · foto profil */}
        <header
          className={`sticky top-0 z-20 w-full transition-[background-color,box-shadow] duration-200 ${
            isScrolled
              ? 'glass !border-x-0 !border-t-0 shadow-[0_6px_20px_-12px_rgb(30_30_30_/_0.25)]'
              : showBerandaBackground
                ? 'glass !border-x-0 !border-t-0'
                : 'bg-transparent'
          }`}
        >
          <div className="w-full max-w-[1440px] h-16 mx-auto px-4 tablet:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0" data-testid="app-brand">
              <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 shadow-[var(--elevation-fab)]">
                <MaterialIcon name="auto_stories" filled className="text-[20px]" />
              </span>
              <h1 className="text-[20px] leading-6 font-extrabold tracking-tight text-on-surface truncate">
                Mindnotes
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('profil')}
                aria-label={`Buka halaman Profil · ${syncRing.label}`}
                title={`Status sinkronisasi: ${syncRing.label}`}
                data-testid="header-profile-button"
                data-sync-status={isOnline ? syncStatus : 'offline'}
                className="relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95"
              >
                <span
                  style={syncRing.ringStyle}
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full transition-all duration-500 ${
                    syncRing.spin ? 'animate-spin' : syncRing.pulse ? 'animate-pulse' : ''
                  }`}
                />
                <span className="relative w-[38px] h-[38px] rounded-full p-[2px] bg-[var(--md-surface)] flex items-center justify-center overflow-hidden shadow-[var(--elevation-card)]">
                  <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-[var(--accent-mint)] text-primary">
                    {googlePhotoUrl ? (
                      <img src={googlePhotoUrl} alt="Foto profil" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <MaterialIcon name="person" filled className="text-[20px]" />
                    )}
                  </span>
                </span>
                {isOnline && syncStatus === 'perlu-login' && (
                  <span
                    data-testid="header-session-expired-badge"
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-[var(--accent-coral)] text-white ring-2 ring-[var(--md-surface)] flex items-center justify-center shadow-sm"
                  >
                    <MaterialIcon name="key_off" className="text-[11px]" />
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {!isOnline && (
          <div role="status" className="w-full max-w-[1440px] mx-auto px-4 tablet:px-6">
            <div className="rounded-full bg-[var(--accent-yellow-soft)] text-on-surface px-4 py-2 flex items-center gap-2 m3-body-medium">
              <MaterialIcon name="wifi_off" className="text-[18px] shrink-0" />
              <span>Kamu sedang offline. Catatan tetap tersimpan dan disinkron nanti.</span>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 tablet:px-6 pt-2 pb-[calc(8rem+env(safe-area-inset-bottom))] tablet:pb-10 animate-fade-through">
          <div
            className={
              mainSettlePhase === 'in'
                ? 'w-full animate-main-reflow-in'
                : mainSettlePhase === 'out'
                  ? 'w-full animate-main-reflow-out'
                  : 'w-full'
            }
          >
            {children}
          </div>
        </main>
      </div>

      {/* Supporting Pane di sisi kanan pada layar tablet ke atas (asimetris, non-modal, GPU transition) */}
      {supportingPane && (
        <aside
          aria-label={supportingPaneTitle ?? 'Panel samping'}
          data-testid={supportingPaneTestId}
          className="hidden tablet:flex shrink-0 w-[clamp(280px,36vw,340px)] desktop:w-[clamp(300px,32vw,390px)] h-dvh sticky top-0 py-3 pr-3 desktop:py-4 desktop:pr-4 z-20 animate-pane-in"
        >
          <div className="w-full h-full rounded-[28px] bg-[var(--md-surface)] border border-[var(--md-outline-variant)] shadow-[var(--elevation-card)] overflow-hidden flex flex-col">
            <div key={supportingPaneKey ?? 'pane'} className="w-full h-full flex flex-col animate-pane-content">
              {supportingPane}
            </div>
          </div>
        </aside>
      )}

      {/* Lapisan keluar GPU saat pane ditutup agar ruang Beranda langsung pulih tanpa ruang kosong */}
      {!supportingPane && exitingPane && (
        <aside
          aria-hidden="true"
          className="hidden tablet:flex fixed inset-y-0 right-0 w-[clamp(280px,36vw,340px)] desktop:w-[clamp(300px,32vw,390px)] h-dvh py-3 pr-3 desktop:py-4 desktop:pr-4 z-20 pointer-events-none animate-pane-out"
        >
          <div className="w-full h-full rounded-[28px] bg-[var(--md-surface)] border border-[var(--md-outline-variant)] shadow-[var(--elevation-card)] overflow-hidden flex flex-col">
            {exitingPane}
          </div>
        </aside>
      )}

      {/* Dock melayang (HP): navbar sembunyi saat scroll turun, muncul saat scroll naik; tombol (+) tetap tampil */}
      {!isKeyboardOpen && (
      <div className="tablet:hidden fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-0 z-30 flex items-center justify-center gap-3 px-4 pointer-events-none">
        <nav
          aria-label="Navigasi utama"
          aria-hidden={isNavHidden}
          data-testid="floating-bottom-navbar"
          data-hidden={isNavHidden ? 'true' : 'false'}
          className={`glass rounded-full p-1.5 flex items-center gap-1 shadow-[var(--elevation-dialog)] transition-[transform,opacity] duration-300 ease-emphasized ${
            isNavHidden
              ? 'translate-y-28 opacity-0 pointer-events-none'
              : 'translate-y-0 opacity-100 pointer-events-auto'
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                tabIndex={isNavHidden ? -1 : undefined}
                onClick={() => handleNav(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                data-testid={`bottom-nav-${item.id}-button`}
                className={`h-12 rounded-full flex items-center justify-center gap-1.5 transition-[background-color,padding,color] duration-300 ease-emphasized ${
                  active ? 'bg-primary text-on-primary px-4' : 'w-12 text-on-surface-variant'
                }`}
              >
                <MaterialIcon name={item.icon} filled={active} className="text-[22px]" />
                {active && <span className="text-[14px] font-bold">{item.label}</span>}
              </button>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={() => openNewCatatan()}
          aria-label="Buat catatan baru"
          data-testid="floating-create-note-button"
          className="pointer-events-auto w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-[var(--elevation-fab)] active:scale-95 transition-transform shrink-0"
        >
          <MaterialIcon name="add" className="text-[24px]" />
        </button>
      </div>
      )}
    </div>
  );
}
