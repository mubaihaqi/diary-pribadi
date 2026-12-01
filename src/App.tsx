import { useEffect } from 'react';
import { AppShell } from './components/AppShell';
import { LoadingScreen } from './components/LoadingScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { BerandaPage } from './pages/BerandaPage';
import { ProfilPage } from './pages/ProfilPage';
import { useAppStore } from './stores/useAppStore';

export function App() {
  const authStage = useAppStore((s) => s.authStage);
  const activeTab = useAppStore((s) => s.activeTab);
  const initializeApp = useAppStore((s) => s.initializeApp);
  const recordBackgroundTime = useAppStore((s) => s.recordBackgroundTime);
  const checkAutoLockOnForeground = useAppStore((s) => s.checkAutoLockOnForeground);
  const setOnlineStatus = useAppStore((s) => s.setOnlineStatus);

  useEffect(() => {
    void initializeApp();
  }, [initializeApp]);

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

  if (authStage === 'setup-pin' || authStage === 'locked') {
    return <PinLockScreen />;
  }

  return (
    <AppShell>
      {activeTab === 'beranda' ? <BerandaPage /> : <ProfilPage />}
    </AppShell>
  );
}

export default App;
