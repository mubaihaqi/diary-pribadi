import { useEffect } from 'react';
import { AppShell } from './components/AppShell';
import { useVisualViewport } from './hooks/useVisualViewport';
import { LoadingScreen } from './components/LoadingScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { SearchView } from './components/SearchView';
import { SyncStatusDialog } from './components/SyncStatusDialog';
import { ArsipPage } from './pages/ArsipPage';
import { BerandaPage } from './pages/BerandaPage';
import { EditorPage } from './pages/EditorPage';
import { ProfilPage } from './pages/ProfilPage';
import { SampahPage } from './pages/SampahPage';
import { useAppStore } from './stores/useAppStore';

export function App() {
  const authStage = useAppStore((s) => s.authStage);
  const activeTab = useAppStore((s) => s.activeTab);
  const activeScreen = useAppStore((s) => s.activeScreen);
  const themeMode = useAppStore((s) => s.themeMode);
  const uiScale = useAppStore((s) => s.uiScale);
  const snackbar = useAppStore((s) => s.snackbar);
  const syncDialogOpen = useAppStore((s) => s.syncDialogOpen);
  const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);
  const dismissSnackbar = useAppStore((s) => s.dismissSnackbar);
  const initializeApp = useAppStore((s) => s.initializeApp);
  const recordBackgroundTime = useAppStore((s) => s.recordBackgroundTime);
  const checkAutoLockOnForeground = useAppStore((s) => s.checkAutoLockOnForeground);
  const setOnlineStatus = useAppStore((s) => s.setOnlineStatus);
  const { keyboardHeight, isKeyboardOpen } = useVisualViewport();

  useEffect(() => {
    void initializeApp();
  }, [initializeApp]);

  useEffect(() => {
    const applyTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const effectiveTheme =
        themeMode === 'system' ? (prefersDark ? 'dark' : 'light') : themeMode;

      document.documentElement.setAttribute('data-theme', effectiveTheme);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute(
          'content',
          effectiveTheme === 'dark' ? '#312C2C' : '#F7FBFA',
        );
      }
    };

    applyTheme();
    if (themeMode !== 'system' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-ui-scale', uiScale);
  }, [uiScale]);

  useEffect(() => {
    if (!snackbar) return undefined;
    const timer = window.setTimeout(() => {
      dismissSnackbar();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [snackbar, dismissSnackbar]);

  useEffect(() => {
    const onOnline = () => setOnlineStatus(true);
    const onOffline = () => setOnlineStatus(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setOnlineStatus]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void recordBackgroundTime();
      } else if (document.visibilityState === 'visible') {
        void checkAutoLockOnForeground();
      }
    };

    const onPageHide = () => {
      void recordBackgroundTime();
    };

    const onPageShow = () => {
      void checkAutoLockOnForeground();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [recordBackgroundTime, checkAutoLockOnForeground]);

  if (authStage === 'loading') {
    return <LoadingScreen />;
  }

  if (authStage === 'onboarding') {
    return <OnboardingScreen />;
  }

  if (authStage === 'setup-pin' || authStage === 'locked') {
    return <PinLockScreen />;
  }

  const isMainScreen = activeScreen.name === 'main';

  return (
    <>
      {activeScreen.name === 'editor' ? (
        <EditorPage
          key={
            activeScreen.catatanId ??
            `new-${activeScreen.defaultDate ?? ''}-${activeScreen.defaultTitle ?? ''}-${activeScreen.defaultKoleksiId ?? ''}`
          }
          catatanId={activeScreen.catatanId}
          initialMode={activeScreen.initialMode}
          defaultDate={activeScreen.defaultDate}
          defaultTitle={activeScreen.defaultTitle}
          defaultKoleksiId={activeScreen.defaultKoleksiId}
        />
      ) : activeScreen.name === 'search' ? (
        <SearchView />
      ) : activeScreen.name === 'arsip' ? (
        <ArsipPage />
      ) : activeScreen.name === 'sampah' ? (
        <SampahPage />
      ) : (
        <AppShell>{activeTab === 'beranda' ? <BerandaPage /> : <ProfilPage />}</AppShell>
      )}

      <SyncStatusDialog open={syncDialogOpen} onClose={() => setSyncDialogOpen(false)} />

      {snackbar && (
        <div
          role="status"
          aria-live="polite"
          data-testid="app-snackbar"
          style={isKeyboardOpen ? { bottom: keyboardHeight + 12 } : undefined}
          className={`fixed left-4 right-4 tablet:left-auto tablet:right-6 tablet:max-w-md z-50 rounded-full bg-inverse-surface text-inverse-on-surface pl-5 pr-2 py-2 shadow-[var(--elevation-dialog)] flex items-center justify-between gap-3 ${
            isMainScreen ? 'bottom-24 tablet:bottom-6' : 'bottom-6'
          }`}
        >
          <span className="m3-body-medium">{snackbar.message}</span>
          <div className="flex items-center gap-1 shrink-0">
            {snackbar.actionLabel && snackbar.onAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = snackbar.onAction;
                  dismissSnackbar();
                  fn?.();
                }}
                data-testid="snackbar-action-button"
                className="m3-label-large text-inverse-primary px-2.5 py-1 min-h-[40px] rounded-full"
              >
                {snackbar.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={dismissSnackbar}
              data-testid="snackbar-close-button"
              className="m3-label-large text-inverse-on-surface/80 px-2 py-1 min-h-[40px] rounded-full"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
