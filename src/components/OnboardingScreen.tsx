import { useState } from 'react';
import { useAppStore } from '../stores/useAppStore';
import { MaterialIcon } from './MaterialIcon';

export function OnboardingScreen() {
  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const skipOnboardingLocal = useAppStore((s) => s.skipOnboardingLocal);
  const isOnline = useAppStore((s) => s.isOnline);

  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setIsConnecting(true);
    try {
      await connectGoogleAccount({ fromOnboarding: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal masuk dengan Google. Silakan coba lagi.'
      );
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <main className="min-h-dvh bg-surface text-on-surface flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm flex flex-col items-center text-center gap-7">
        <div className="w-20 h-20 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shadow-[var(--elevation-fab)]">
          <MaterialIcon name="menu_book" filled className="text-[40px]" />
        </div>

        <div className="space-y-2">
          <p className="m3-label-medium text-primary uppercase tracking-wider">Diary Pribadi</p>
          <h1 className="m3-headline-small text-on-surface">Ruang jurnalmu yang tenang</h1>
          <p className="m3-body-medium text-on-surface-variant">
            Masuk dengan Google untuk menyelaraskan catatan dan PIN 6 angka lewat Google Drive
            dan Sheets milikmu sendiri—tanpa server tambahan.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="w-full rounded-md bg-error-container text-on-error-container px-4 py-3 text-left m3-body-medium flex items-start gap-2.5"
          >
            <MaterialIcon name="error" className="text-[20px] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="w-full space-y-3">
          <button
            type="button"
            disabled={isConnecting || !isOnline}
            onClick={() => void handleGoogleLogin()}
            className="w-full h-12 px-6 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center justify-center gap-2.5 m3-state disabled:opacity-50 disabled:pointer-events-none"
          >
            <MaterialIcon name={isConnecting ? 'sync' : 'login'} className="text-[20px]" />
            <span>{isConnecting ? 'Menghubungkan Google…' : 'Masuk dengan Google'}</span>
          </button>

          {!isOnline && (
            <p className="m3-body-medium text-warn">
              Kamu sedang offline. Kamu tetap bisa mulai menulis secara lokal dulu.
            </p>
          )}

          <button
            type="button"
            disabled={isConnecting}
            onClick={() => void skipOnboardingLocal()}
            className="w-full h-12 px-4 rounded-full text-primary m3-label-large m3-state"
          >
            Lanjutkan lokal dulu (tanpa Google)
          </button>
        </div>
      </div>
    </main>
  );
}
