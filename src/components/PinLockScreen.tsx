import { useEffect, useState } from 'react';
import { useAppStore } from '../stores/useAppStore';
import { getCooldownRemainingSeconds } from '../utils/pinLockPolicy';
import { dapatkanSapaan } from '../utils/tanggal';
import { MaterialIcon } from './MaterialIcon';

const DIGIT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinLockScreen() {
  const authStage = useAppStore((s) => s.authStage);
  const cooldownUntil = useAppStore((s) => s.cooldownUntil);
  const googleConnected = useAppStore((s) => s.googleConnected);
  const googleEmail = useAppStore((s) => s.googleEmail);
  const isOnline = useAppStore((s) => s.isOnline);
  const setupPin = useAppStore((s) => s.setupPin);
  const submitPin = useAppStore((s) => s.submitPin);
  const recoverPinWithGoogle = useAppStore((s) => s.recoverPinWithGoogle);

  const isSetup = authStage === 'setup-pin';
  const [setupStep, setSetupStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [digits, setDigits] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(() => getCooldownRemainingSeconds(cooldownUntil));
  const [showForgotDialog, setShowForgotDialog] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);

  useEffect(() => {
    const updateRemaining = () => {
      setCooldownSec(getCooldownRemainingSeconds(cooldownUntil));
    };
    updateRemaining();
    if (cooldownUntil <= Date.now()) return undefined;
    const timer = window.setInterval(updateRemaining, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  useEffect(() => {
    setDigits('');
    setFirstPin('');
    setSetupStep('create');
    setErrorMsg(null);
  }, [authStage]);

  const triggerShake = (message: string) => {
    setErrorMsg(message);
    setShake(true);
    window.setTimeout(() => setShake(false), 360);
  };

  const handleCompleteSixDigits = async (pinValue: string) => {
    if (isBusy) return;

    if (isSetup) {
      if (setupStep === 'create') {
        setFirstPin(pinValue);
        setDigits('');
        setErrorMsg(null);
        setSetupStep('confirm');
        return;
      }

      if (pinValue !== firstPin) {
        setFirstPin('');
        setDigits('');
        setSetupStep('create');
        triggerShake('PIN konfirmasi tidak cocok. Silakan buat ulang 6 angka.');
        return;
      }

      setIsBusy(true);
      try {
        await setupPin(pinValue);
      } catch {
        setDigits('');
        triggerShake('Gagal menyimpan PIN di perangkat. Coba ulangi lagi.');
      } finally {
        setIsBusy(false);
      }
      return;
    }

    setIsBusy(true);
    try {
      const result = await submitPin(pinValue);
      if (!result.ok) {
        setDigits('');
        triggerShake(result.errorMessage ?? 'PIN tidak sesuai.');
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleDigitPress = (digit: string) => {
    if (isBusy || cooldownSec > 0 || showForgotDialog) return;
    if (digits.length >= 6) return;
    setErrorMsg(null);
    const next = digits + digit;
    setDigits(next);
    if (next.length === 6) {
      void handleCompleteSixDigits(next);
    }
  };

  const handleBackspace = () => {
    if (isBusy || cooldownSec > 0 || showForgotDialog) return;
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (showForgotDialog) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        handleDigitPress(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const titleText = isSetup
    ? setupStep === 'create'
      ? 'Buat PIN 6 angka'
      : 'Konfirmasi PIN 6 angka'
    : 'Masukkan PIN 6 angka';

  const subtitleText = isSetup
    ? setupStep === 'create'
      ? 'PIN digunakan untuk menjaga jurnalmu tetap aman.'
      : 'Masukkan kembali 6 angka PIN yang sama.'
    : `${dapatkanSapaan()}, buka diarimu dengan PIN.`;

  return (
    <main className="sketch-page min-h-dvh w-full text-on-surface flex flex-col items-center justify-between px-6 py-8 select-none">
      <header className="w-full max-w-sm flex flex-col items-center text-center pt-4 gap-3">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-yellow)] text-[#1e1e1e] flex items-center justify-center shadow-[var(--elevation-card)]">
          <MaterialIcon name={isSetup ? 'lock_open' : 'lock'} />
        </div>
        <div className="space-y-1">
          <p className="m3-label-medium text-primary tracking-wide uppercase">Mindnotes</p>
          <h1 className="text-[24px] leading-[30px] font-semibold tracking-tight text-on-surface">
            {titleText}
          </h1>
          <p className="m3-body-medium text-on-surface-variant">{subtitleText}</p>
        </div>
      </header>

      <section className="w-full max-w-xs flex flex-col items-center gap-6 my-auto py-6">
        {/* 6 indikator titik PIN */}
        <div
          className={`flex items-center justify-center gap-4 ${shake ? 'animate-pin-shake' : ''}`}
          role="status"
          aria-label={`Sudah terisi ${digits.length} dari 6 angka PIN`}
        >
          {Array.from({ length: 6 }, (_, index) => {
            const filled = index < digits.length;
            return (
              <span
                key={index}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  filled
                    ? 'bg-primary scale-110'
                    : 'bg-surface-container-highest border border-outline'
                }`}
              />
            );
          })}
        </div>

        {/* Pesan error / jeda */}
        <div className="min-h-[40px] flex items-center justify-center text-center px-2">
          {cooldownSec > 0 ? (
            <p className="m3-body-medium text-error flex items-center gap-1.5" role="alert">
              <MaterialIcon name="timer" className="text-[18px]" />
              <span>Terlalu banyak percobaan salah. Tunggu {cooldownSec} detik.</span>
            </p>
          ) : errorMsg ? (
            <p className="m3-body-medium text-error flex items-center gap-1.5" role="alert">
              <MaterialIcon name="error" className="text-[18px]" />
              <span>{errorMsg}</span>
            </p>
          ) : isSetup && setupStep === 'confirm' ? (
            <button
              type="button"
              onClick={() => {
                setSetupStep('create');
                setFirstPin('');
                setDigits('');
                setErrorMsg(null);
              }}
              className="m3-label-large text-primary px-3 py-2 min-h-[48px] rounded-full m3-state"
            >
              Ubah PIN pertama
            </button>
          ) : (
            <span className="m3-body-medium text-on-surface-variant opacity-0" aria-hidden="true">
              .
            </span>
          )}
        </div>

        {/* Keypad 3x4 tombol bulat 72px */}
        <div className="grid grid-cols-3 gap-x-6 gap-y-4 justify-items-center">
          {DIGIT_KEYS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isBusy || cooldownSec > 0}
              onClick={() => handleDigitPress(digit)}
              aria-label={`Angka ${digit}`}
              data-testid={`pin-digit-${digit}-button`}
              className="w-[72px] h-[72px] rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] text-on-surface m3-title-large font-medium flex items-center justify-center m3-state disabled:opacity-40 disabled:pointer-events-none"
            >
              {digit}
            </button>
          ))}

          <div className="w-[72px] h-[72px]" aria-hidden="true" />

          <button
            type="button"
            disabled={isBusy || cooldownSec > 0}
            onClick={() => handleDigitPress('0')}
            aria-label="Angka 0"
            data-testid="pin-digit-0-button"
            className="w-[72px] h-[72px] rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] text-on-surface m3-title-large font-medium flex items-center justify-center m3-state disabled:opacity-40 disabled:pointer-events-none"
          >
            0
          </button>

          <button
            type="button"
            disabled={isBusy || cooldownSec > 0 || digits.length === 0}
            onClick={handleBackspace}
            aria-label="Hapus angka"
            data-testid="pin-backspace-button"
            className="w-[72px] h-[72px] rounded-full bg-[var(--sketch-soft)] text-on-surface-variant flex items-center justify-center m3-state disabled:opacity-40 disabled:pointer-events-none"
          >
            <MaterialIcon name="backspace" />
          </button>
        </div>
      </section>

      <footer className="w-full max-w-sm flex justify-center pb-2">
        {!isSetup ? (
          <button
            type="button"
            onClick={() => {
              setForgotError(null);
              setShowForgotDialog(true);
            }}
            data-testid="pin-forgot-button"
            className="m3-label-large text-primary px-4 min-h-[48px] rounded-full m3-state"
          >
            Lupa PIN
          </button>
        ) : (
          <p className="m3-body-medium text-on-surface-variant text-center">
            PIN disimpan aman secara lokal di perangkatmu.
          </p>
        )}
      </footer>

      {showForgotDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-scrim/30 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dialog-lupa-pin-title"
          data-testid="pin-forgot-dialog"
        >
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-surface-container-lowest text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
            <h2 id="dialog-lupa-pin-title" className="m3-title-large font-semibold">
              Pulihkan PIN lewat Google
            </h2>

            {googleConnected ? (
              <>
                <p className="m3-body-medium text-on-surface-variant">
                  Untuk mereset PIN yang terlupa, verifikasi kepemilikan dengan masuk kembali
                  menggunakan akun Google yang tertaut
                  {googleEmail ? ` (${googleEmail})` : ''}. Setelah berhasil, kamu dapat langsung
                  membuat PIN 6 angka yang baru.
                </p>

                {!isOnline && (
                  <p
                    role="status"
                    className="rounded-2xl bg-[var(--accent-yellow-soft)] text-on-surface px-3.5 py-2.5 m3-body-medium"
                  >
                    Kamu sedang offline. Hubungkan ke internet terlebih dahulu untuk memverifikasi
                    akun Google.
                  </p>
                )}

                {forgotError && (
                  <p
                    role="alert"
                    data-testid="pin-forgot-error"
                    className="rounded-2xl bg-error-container text-on-error-container px-3.5 py-2.5 m3-body-medium"
                  >
                    {forgotError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={forgotBusy}
                    onClick={() => setShowForgotDialog(false)}
                    data-testid="pin-forgot-cancel-button"
                    className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state disabled:opacity-45"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={forgotBusy || !isOnline}
                    onClick={async () => {
                      setForgotBusy(true);
                      setForgotError(null);
                      try {
                        const res = await recoverPinWithGoogle();
                        if (res.ok) {
                          setShowForgotDialog(false);
                        } else {
                          setForgotError(res.errorMessage ?? 'Verifikasi Google gagal.');
                        }
                      } finally {
                        setForgotBusy(false);
                      }
                    }}
                    data-testid="pin-forgot-google-verify-button"
                    className="m3-label-large bg-primary text-on-primary px-5 h-12 rounded-full inline-flex items-center gap-2 m3-state disabled:opacity-45"
                  >
                    <MaterialIcon name={forgotBusy ? 'sync' : 'verified_user'} className="text-[18px]" />
                    <span>{forgotBusy ? 'Memverifikasi…' : 'Verifikasi Google'}</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="m3-body-medium text-on-surface-variant">
                  Akun Google belum tertaut di perangkat ini, sehingga pemulihan PIN lewat
                  verifikasi Google belum tersedia. Pemulihan PIN hanya dapat memverifikasi akun
                  Google yang sudah ditautkan sebelumnya di menu Profil.
                </p>
                <div className="flex items-center justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotDialog(false)}
                    data-testid="pin-forgot-close-button"
                    className="m3-label-large bg-primary text-on-primary px-5 h-12 rounded-full m3-state"
                  >
                    Tutup
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
