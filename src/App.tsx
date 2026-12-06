import { useEffect, useRef } from 'react';
import { AppShell } from './components/AppShell';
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
  const syncDialogOpen = useAppStore((s) => s.syncDialogOpen);
  const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);
  const initializeApp = useAppStore((s) => s.initializeApp);
  const recordBackgroundTime = useAppStore((s) => s.recordBackgroundTime);
  const checkAutoLockOnForeground = useAppStore((s) => s.checkAutoLockOnForeground);
  const setOnlineStatus = useAppStore((s) => s.setOnlineStatus);
  const skipNextPopRef = useRef(false);
  const wasInSubViewRef = useRef(false);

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

  // Penjaga riwayat peramban agar gesture/tombol Back HP kembali di dalam PWA, bukan langsung keluar aplikasi
  useEffect(() => {
    if (authStage !== 'unlocked') return;

    const inSubView = activeScreen.name !== 'main' || activeTab !== 'beranda';
    const currentState = window.history.state as { mindnotesGuard?: boolean } | null;

    if (inSubView) {
      if (!currentState?.mindnotesGuard) {
        window.history.pushState({ mindnotesGuard: true }, '');
      }
      wasInSubViewRef.current = true;
    } else if (wasInSubViewRef.current) {
      wasInSubViewRef.current = false;
      if (currentState?.mindnotesGuard) {
        skipNextPopRef.current = true;
        window.history.back();
      }
    }
  }, [authStage, activeScreen.name, activeTab]);

  useEffect(() => {
    if (authStage !== 'unlocked') return undefined;

    const onPopState = () => {
      if (skipNextPopRef.current) {
        skipNextPopRef.current = false;
        return;
      }

      const state = useAppStore.getState();
      if (state.syncDialogOpen) {
        state.setSyncDialogOpen(false);
        if (state.activeScreen.name !== 'main' || state.activeTab !== 'beranda') {
          window.history.pushState({ mindnotesGuard: true }, '');
        }
        return;
      }

      if (state.activeScreen.name === 'editor') {
        const evt = new CustomEvent('mindnotes:editor-back', { cancelable: true });
        window.dispatchEvent(evt);
        if (evt.defaultPrevented) {
          window.history.pushState({ mindnotesGuard: true }, '');
        }
        return;
      }

      if (state.activeScreen.name !== 'main') {
        state.closeSubScreen();
        return;
      }

      if (state.activeTab !== 'beranda') {
        state.setActiveTab('beranda');
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [authStage]);

  if (authStage === 'loading') {
    return <LoadingScreen />;
  }

  if (authStage === 'onboarding') {
    return <OnboardingScreen />;
  }

  if (authStage === 'setup-pin' || authStage === 'locked') {
    return <PinLockScreen />;
  }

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
    </>
  );
}

export default App;
