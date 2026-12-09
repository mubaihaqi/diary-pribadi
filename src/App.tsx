import { useEffect, useRef } from 'react';
import { AppShell } from './components/AppShell';
import { LoadingScreen } from './components/LoadingScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { SearchView } from './components/SearchView';
import { SyncStatusDialog } from './components/SyncStatusDialog';
import { useIsTabletUp } from './hooks/useIsTabletUp';
import { ArsipPage } from './pages/ArsipPage';
import { BakuPage } from './pages/BakuPage';
import { BerandaPage } from './pages/BerandaPage';
import { EditorPage } from './pages/EditorPage';
import { ProfilPage } from './pages/ProfilPage';
import { SampahPage } from './pages/SampahPage';
import { useAppStore } from './stores/useAppStore';
import { PALETTE_SURFACE_COLORS } from './utils/palette';
import {
  clearSubViewHashIfNeeded,
  ensureRootHistoryEntry,
  ensureSubViewHistoryEntry,
  type MindnotesHistoryState,
} from './utils/historyNavigation';

export function App() {
  const authStage = useAppStore((s) => s.authStage);
  const activeTab = useAppStore((s) => s.activeTab);
  const activeScreen = useAppStore((s) => s.activeScreen);
  const themeMode = useAppStore((s) => s.themeMode);
  const palette = useAppStore((s) => s.palette);
  const customPalette = useAppStore((s) => s.customPalette);
  const uiScale = useAppStore((s) => s.uiScale);
  const syncDialogOpen = useAppStore((s) => s.syncDialogOpen);
  const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);
  const initializeApp = useAppStore((s) => s.initializeApp);
  const recordBackgroundTime = useAppStore((s) => s.recordBackgroundTime);
  const checkAutoLockOnForeground = useAppStore((s) => s.checkAutoLockOnForeground);
  const setOnlineStatus = useAppStore((s) => s.setOnlineStatus);
  const skipNextPopRef = useRef(false);
  const wasInSubViewRef = useRef(false);
  const isTabletUp = useIsTabletUp();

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
      document.documentElement.dataset.palette = palette;
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        const computedSurface =
          typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
            ? window.getComputedStyle(document.documentElement).getPropertyValue('--md-surface').trim()
            : '';
        if (palette === 'custom') {
          if (computedSurface) themeMeta.setAttribute('content', computedSurface);
        } else {
          themeMeta.setAttribute(
            'content',
            computedSurface || PALETTE_SURFACE_COLORS[palette][effectiveTheme],
          );
        }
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
  }, [themeMode, palette, customPalette]);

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

    ensureRootHistoryEntry();

    const inSubView = activeScreen.name !== 'main' || activeTab !== 'beranda';
    const currentState = window.history.state as MindnotesHistoryState | null;

    if (inSubView) {
      if (!currentState?.mindnotesGuard) {
        const targetScreen =
          activeScreen.name === 'editor'
            ? activeScreen.initialMode === 'lihat'
              ? 'lihat'
              : 'editor'
            : activeScreen.name !== 'main'
              ? activeScreen.name
              : activeTab;
        ensureSubViewHistoryEntry(targetScreen);
      }
      wasInSubViewRef.current = true;
    } else if (wasInSubViewRef.current) {
      wasInSubViewRef.current = false;
      if (currentState?.mindnotesGuard) {
        skipNextPopRef.current = true;
        window.history.back();
      } else {
        clearSubViewHashIfNeeded();
      }
    }
  }, [authStage, activeScreen, activeTab]);

  useEffect(() => {
    if (authStage !== 'unlocked') return undefined;

    let needsUserGestureRearm = false;

    const rearmGuardOnGesture = () => {
      if (!needsUserGestureRearm) return;
      const state = useAppStore.getState();
      const inSubView = state.activeScreen.name !== 'main' || state.activeTab !== 'beranda';
      if (!inSubView) {
        needsUserGestureRearm = false;
        return;
      }
      const screenKey =
        state.activeScreen.name === 'editor'
          ? 'lihat'
          : state.activeScreen.name !== 'main'
            ? state.activeScreen.name
            : state.activeTab;
      ensureSubViewHistoryEntry(screenKey);
      needsUserGestureRearm = false;
    };

    const onPopState = () => {
      if (skipNextPopRef.current) {
        skipNextPopRef.current = false;
        clearSubViewHashIfNeeded();
        return;
      }

      const state = useAppStore.getState();
      if (state.syncDialogOpen) {
        state.setSyncDialogOpen(false);
        if (state.activeScreen.name !== 'main' || state.activeTab !== 'beranda') {
          ensureSubViewHistoryEntry(
            state.activeScreen.name === 'editor' ? 'editor' : state.activeScreen.name
          );
          needsUserGestureRearm = true;
        }
        return;
      }

      if (state.activeScreen.name === 'editor') {
        const evt = new CustomEvent('mindnotes:editor-back', { cancelable: true });
        window.dispatchEvent(evt);
        if (evt.defaultPrevented) {
          ensureSubViewHistoryEntry('editor');
          needsUserGestureRearm = true;
        } else {
          clearSubViewHashIfNeeded();
        }
        return;
      }

      if (state.activeScreen.name !== 'main') {
        state.closeSubScreen();
        clearSubViewHashIfNeeded();
        return;
      }

      if (state.activeTab !== 'beranda') {
        state.setActiveTab('beranda');
        clearSubViewHashIfNeeded();
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('pointerdown', rearmGuardOnGesture, { capture: true, passive: true });
    window.addEventListener('keydown', rearmGuardOnGesture, { capture: true });
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pointerdown', rearmGuardOnGesture, { capture: true });
      window.removeEventListener('keydown', rearmGuardOnGesture, { capture: true });
    };
  }, [authStage]);

  useEffect(() => {
    if (authStage !== 'unlocked') return undefined;
    const syncBakuHash = () => {
      if (window.location.hash === '#baku') {
        const state = useAppStore.getState();
        if (state.activeScreen.name !== 'baku') {
          state.openBaku();
        }
      }
    };
    syncBakuHash();
    window.addEventListener('hashchange', syncBakuHash);
    return () => window.removeEventListener('hashchange', syncBakuHash);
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

  const isSearchPane = isTabletUp && activeScreen.name === 'search';
  const isProfilPane = isTabletUp && activeScreen.name === 'main' && activeTab === 'profil';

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
      ) : !isTabletUp && activeScreen.name === 'search' ? (
        <SearchView />
      ) : activeScreen.name === 'arsip' ? (
        <ArsipPage />
      ) : activeScreen.name === 'sampah' ? (
        <SampahPage />
      ) : activeScreen.name === 'baku' ? (
        <BakuPage />
      ) : (
        <AppShell
          supportingPane={
            isSearchPane ? (
              <SearchView variant="pane" />
            ) : isProfilPane ? (
              <ProfilPage variant="pane" />
            ) : null
          }
          supportingPaneKey={isSearchPane ? 'search' : isProfilPane ? 'profil' : null}
          supportingPaneTitle={
            isSearchPane ? 'Panel Pencarian' : isProfilPane ? 'Panel Profil' : undefined
          }
          supportingPaneTestId={
            isSearchPane
              ? 'supporting-pane-search'
              : isProfilPane
                ? 'supporting-pane-profil'
                : undefined
          }
        >
          {!isTabletUp && activeTab === 'profil' ? (
            <ProfilPage />
          ) : (
            <BerandaPage isSplitPaneOpen={isSearchPane || isProfilPane} />
          )}
        </AppShell>
      )}

      <SyncStatusDialog open={syncDialogOpen} onClose={() => setSyncDialogOpen(false)} />
    </>
  );
}

export default App;
