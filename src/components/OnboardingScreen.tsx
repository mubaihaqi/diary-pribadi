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
    <main className="sketch-page min-h-dvh w-full text-on-surface flex flex-col items-center justify-center px-6 py-10">
      <div className="sketch-card-alt w-full max-w-sm rounded-3xl bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] p-7 flex flex-col items-center text-center gap-6">
        <div
          style={{ background: 'var(--accent-yellow)', color: '#1e1e1e' }}
          className="w-20 h-20 rounded-2xl flex items-center justify-center shadow-[var(--elevation-card)]"
        >
          <MaterialIcon name="menu_book" filled className="text-[40px]" />
        </div>

        <div className="space-y-2">
          <p className="m3-label-medium text-primary uppercase tracking-wider">Diary Pribadi</p>
          <h1 className="text-[26px] leading-[32px] font-semibold tracking-tight text-on-surface">
            Ruang jurnalmu yang tenang
          </h1>
          <p className="m3-body-medium text-on-surface-variant">
            Masuk dengan Google untuk menyelaraskan catatan dan PIN 6 angka lewat Google Drive
            dan Sheets milikmu sendiri—tanpa server tambahan.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="w-full rounded-2xl bg-error-container text-on-error-container px-4 py-3 text-left m3-body-medium flex items-start gap-2.5"
          >
            <MaterialIcon name="error" className="text-[20px] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="w-full space-y-2.5">
          <button
            type="button"
            disabled={isConnecting || !isOnline}
            onClick={() => void handleGoogleLogin()}
            data-testid="onboarding-google-login-button"
            className="w-full h-12 px-6 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center justify-center gap-2.5 shadow-[var(--elevation-fab)] m3-state disabled:opacity-50 disabled:pointer-events-none"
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
            data-testid="onboarding-local-button"
            className="w-full h-12 px-4 rounded-full text-primary m3-label-large m3-state"
          >
            Lanjutkan lokal dulu (tanpa Google)
          </button>
        </div>
      </div>
    </main>
  );
}
