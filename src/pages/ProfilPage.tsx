import { MoodInsightsCard } from '../components/MoodInsightsCard';
import { PhotoBackgroundLayers } from '../components/PhotoBackgroundLayers';
import { WeeklyRecapButton } from '../components/WeeklyRecapButton';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore, type ThemePreference } from '../stores/useAppStore';
import { HOME_BG_MAX_BLUR, HOME_BG_MAX_DIM } from '../utils/homeBackground';
import { AUTO_LOCK_OPTIONS, getAutoLockOption } from '../utils/pinLockPolicy';
import { UI_SCALE_OPTIONS, getUiScaleOption } from '../utils/uiScale';
import {
  applyCustomPalette,
  applyPaletteToDocument,
  clearCustomPaletteStyle,
  PALETTE_OPTIONS,
  type PalettePreference,
} from '../utils/palette';
import {
  buildCustomSeeds,
  DEFAULT_CUSTOM_PALETTE,
  type CustomPaletteInput,
  type CustomPaletteTint,
} from '../theme/customPalette';

const TINT_OPTIONS: ReadonlyArray<{
  id: CustomPaletteTint;
  label: string;
  swatchLight: string;
  swatchDark: string;
}> = [
  { id: 'ikut', label: 'Ikut warna utama', swatchLight: '', swatchDark: '' },
  { id: 'netral', label: 'Netral', swatchLight: '#F4F4F5', swatchDark: '#1C1C1E' },
  { id: 'hangat', label: 'Hangat', swatchLight: '#FAF2E6', swatchDark: '#231D16' },
  { id: 'dingin', label: 'Dingin', swatchLight: '#ECF3FC', swatchDark: '#141D2B' },
];

const THEME_OPTIONS: ReadonlyArray<{ id: ThemePreference; label: string; icon: string }> = [
  { id: 'light', label: 'Terang', icon: 'light_mode' },
  { id: 'dark', label: 'Gelap', icon: 'dark_mode' },
  { id: 'system', label: 'Sistem', icon: 'contrast' },
];

export function ProfilPage({ variant = 'page' }: { variant?: 'page' | 'pane' } = {}) {
  const isPane = variant === 'pane';
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const lockApp = useAppStore((s) => s.lockApp);
  const openArsip = useAppStore((s) => s.openArsip);
  const openSampah = useAppStore((s) => s.openSampah);
  const openBaku = useAppStore((s) => s.openBaku);
  const catatanList = useAppStore((s) => s.catatanList);
  const arsipList = useAppStore((s) => s.arsipList);
  const sampahList = useAppStore((s) => s.sampahList);

  const googleConnected = useAppStore((s) => s.googleConnected);
  const googleEmail = useAppStore((s) => s.googleEmail);
  const googleName = useAppStore((s) => s.googleName);
  const googlePhotoUrl = useAppStore((s) => s.googlePhotoUrl);
  const spreadsheetId = useAppStore((s) => s.spreadsheetId);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const syncMessage = useAppStore((s) => s.syncMessage);
  const isOnline = useAppStore((s) => s.isOnline);
  const themeMode = useAppStore((s) => s.themeMode);
  const palette = useAppStore((s) => s.palette);
  const customPalette = useAppStore((s) => s.customPalette);
  const homeBackground = useAppStore((s) => s.homeBackground);
  const uiScale = useAppStore((s) => s.uiScale);

  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const disconnectGoogleAccount = useAppStore((s) => s.disconnectGoogleAccount);
  const refreshGoogleSessionAndSync = useAppStore((s) => s.refreshGoogleSessionAndSync);
  // Dinonaktifkan sementara bersama tombol Detail kartu Google Drive & Sheets
  // const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const setPalette = useAppStore((s) => s.setPalette);
  const setCustomPalette = useAppStore((s) => s.setCustomPalette);
  const setHomeBackgroundImage = useAppStore((s) => s.setHomeBackgroundImage);
  const setHomeBackgroundSettings = useAppStore((s) => s.setHomeBackgroundSettings);
  const resetHomeBackground = useAppStore((s) => s.resetHomeBackground);
  const setUiScale = useAppStore((s) => s.setUiScale);
  const exportLocalBackup = useAppStore((s) => s.exportLocalBackup);
  const importLocalBackup = useAppStore((s) => s.importLocalBackup);
  const pinEnabled = useAppStore((s) => s.pinEnabled);
  const autoLockTimeout = useAppStore((s) => s.autoLockTimeout);
  const setupPin = useAppStore((s) => s.setupPin);
  const changePin = useAppStore((s) => s.changePin);
  const disablePin = useAppStore((s) => s.disablePin);
  const setAutoLockTimeout = useAppStore((s) => s.setAutoLockTimeout);
  const showCalendarCard = useAppStore((s) => s.showCalendarCard);
  const setShowCalendarCard = useAppStore((s) => s.setShowCalendarCard);
  const showMotivationCard = useAppStore((s) => s.showMotivationCard);
  const setShowMotivationCard = useAppStore((s) => s.setShowMotivationCard);
  const berandaKartuMode = useAppStore((s) => s.berandaKartuMode);
  const setBerandaKartuMode = useAppStore((s) => s.setBerandaKartuMode);

  const [isBusy, setIsBusy] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [appearanceSheetOpen, setAppearanceSheetOpen] = useState(false);
  const [customSheetOpen, setCustomSheetOpen] = useState(false);
  const [draftCustom, setDraftCustom] = useState<CustomPaletteInput>(DEFAULT_CUSTOM_PALETTE);
  const prevPaletteBeforeCustomRef = useRef<PalettePreference>('teal');

  // State Background Foto
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessingBg, setIsProcessingBg] = useState(false);
  const [bgUploadError, setBgUploadError] = useState<string | null>(null);

  // State Ekspor/Impor Cadangan JSON
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupBusy, setBackupBusy] = useState<'idle' | 'export' | 'import'>('idle');
  const [backupFeedback, setBackupFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // State Dialog Kunci PIN (aktifkan, ganti, nonaktifkan)
  const [pinDialogMode, setPinDialogMode] = useState<'closed' | 'enable' | 'change' | 'disable'>('closed');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const { viewportHeight, keyboardHeight, isKeyboardOpen } = useVisualViewport();

  const handleGoogleAuth = async (mode: 'connect' | 'refresh') => {
    setIsBusy(true);
    setAccountError(null);
    try {
      if (mode === 'connect') await connectGoogleAccount();
      else await refreshGoogleSessionAndSync();
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : mode === 'connect'
            ? 'Gagal masuk dengan Google.'
            : 'Gagal memperbarui sesi Google.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportBackup = async () => {
    setBackupBusy('export');
    try {
      const result = await exportLocalBackup();
      setBackupFeedback({ ok: result.ok, message: result.message });
    } finally {
      setBackupBusy('idle');
    }
  };

  const handleImportFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input agar memilih ulang berkas yang sama tetap memicu onChange.
    event.target.value = '';
    if (!file) return;

    setBackupBusy('import');
    try {
      const result = await importLocalBackup(file);
      setBackupFeedback({ ok: result.ok, message: result.message });
    } finally {
      setBackupBusy('idle');
    }
  };

  const handleBackgroundFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setIsProcessingBg(true);
    setBgUploadError(null);
    try {
      await setHomeBackgroundImage(file);
    } catch (err) {
      setBgUploadError(err instanceof Error ? err.message : 'Gagal memproses gambar latar.');
    } finally {
      setIsProcessingBg(false);
    }
  };

  const handleResetBackground = async () => {
    setBgUploadError(null);
    await resetHomeBackground();
  };

  const openPinDialog = (mode: 'enable' | 'change' | 'disable') => {
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
    setPinError(null);
    setPinDialogMode(mode);
  };

  const handleSubmitPinDialog = async () => {
    if (pinDialogMode === 'closed') return;

    if (pinDialogMode === 'change' || pinDialogMode === 'disable') {
      if (!/^\d{6}$/.test(currentPin)) {
        setPinError('Masukkan PIN saat ini (6 angka).');
        return;
      }
    }

    if (pinDialogMode === 'enable' || pinDialogMode === 'change') {
      if (!/^\d{6}$/.test(newPin)) {
        setPinError('PIN baru harus terdiri dari 6 angka.');
        return;
      }
      if (newPin !== confirmNewPin) {
        setPinError('Konfirmasi PIN baru tidak cocok.');
        return;
      }
    }

    setPinBusy(true);
    setPinError(null);
    try {
      if (pinDialogMode === 'enable') {
        await setupPin(newPin);
        setPinDialogMode('closed');
        return;
      }

      const res =
        pinDialogMode === 'change'
          ? await changePin(currentPin, newPin)
          : await disablePin(currentPin);
      if (!res.ok) {
        setPinError(res.errorMessage ?? 'Gagal memperbarui pengaturan PIN.');
        return;
      }
      setPinDialogMode('closed');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal memperbarui pengaturan PIN.');
    } finally {
      setPinBusy(false);
    }
  };

  const isDarkActive =
    themeMode === 'dark' ||
    (themeMode === 'system' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const activeThemeOption = THEME_OPTIONS.find((opt) => opt.id === themeMode) ?? THEME_OPTIONS[0];
  const savedCustomSeeds = useMemo(
    () => (customPalette ? buildCustomSeeds(customPalette) : null),
    [customPalette],
  );
  const previewCustomResult = useMemo(() => buildCustomSeeds(draftCustom), [draftCustom]);
  const savedCustomLightDots = savedCustomSeeds
    ? [
        savedCustomSeeds.light['--s-primary'],
        savedCustomSeeds.light['--s-secondary'],
        savedCustomSeeds.light['--s-highlight'],
        savedCustomSeeds.light['--s-card'],
      ]
    : null;

  const builtInPaletteOption =
    PALETTE_OPTIONS.find((opt) => opt.id === palette) ?? PALETTE_OPTIONS[0];
  const activePaletteLabel = palette === 'custom' ? 'Buatanku' : builtInPaletteOption.label;
  const activePaletteDots: readonly string[] =
    palette === 'custom'
      ? savedCustomSeeds
        ? (() => {
            const s = isDarkActive ? savedCustomSeeds.dark : savedCustomSeeds.light;
            return [s['--s-primary'], s['--s-secondary'], s['--s-highlight'], s['--s-card']];
          })()
        : [DEFAULT_CUSTOM_PALETTE.primary, DEFAULT_CUSTOM_PALETTE.secondary, DEFAULT_CUSTOM_PALETTE.highlight, '#FFFFFF']
      : isDarkActive
        ? builtInPaletteOption.dotsDark
        : builtInPaletteOption.dotsLight;

  const syncThemeColorMeta = () => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeMeta) return;
    const surface = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue('--md-surface')
      .trim();
    if (surface) themeMeta.setAttribute('content', surface);
  };

  const openCustomPaletteSheet = () => {
    prevPaletteBeforeCustomRef.current = palette;
    const initial = customPalette ?? DEFAULT_CUSTOM_PALETTE;
    setDraftCustom(initial);
    setAppearanceSheetOpen(false);
    setCustomSheetOpen(true);
    applyCustomPalette(initial, { persist: false });
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.palette = 'custom';
    }
    syncThemeColorMeta();
  };

  const updateDraftCustom = (next: CustomPaletteInput) => {
    setDraftCustom(next);
    applyCustomPalette(next, { persist: false });
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.palette = 'custom';
    }
    syncThemeColorMeta();
  };

  const cancelCustomPaletteSheet = () => {
    setCustomSheetOpen(false);
    if (customPalette) {
      applyCustomPalette(customPalette, { persist: false });
    } else {
      clearCustomPaletteStyle();
    }
    applyPaletteToDocument(prevPaletteBeforeCustomRef.current);
    syncThemeColorMeta();
  };

  const saveCustomPaletteSheet = () => {
    setCustomPalette(draftCustom);
    setCustomSheetOpen(false);
    syncThemeColorMeta();
  };

  const totalLocalNotes = catatanList.length + arsipList.length + sampahList.length;

  const appearanceSheetBody = (
    <div className="space-y-4">
      {/* Tema Tampilan */}
      <div className="space-y-2">
        <p className="text-[12px] font-bold text-on-surface-variant px-0.5">Tema Tampilan</p>
        <div
          role="group"
          aria-label="Pilih tema tampilan"
          className="grid grid-cols-3 gap-1 bg-[var(--sketch-soft)] p-1 rounded-full"
        >
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => void setThemeMode(opt.id)}
                data-testid={`profile-theme-${opt.id}-button`}
                className={`min-h-[40px] h-10 px-2.5 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors m3-state ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name={opt.icon} className="text-[17px]" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Palet Warna */}
      <div className="space-y-2">
        <p className="text-[12px] font-bold text-on-surface-variant px-0.5">Palet Warna</p>
        <div
          role="radiogroup"
          aria-label="Pilih nuansa palet warna"
          data-testid="profile-palette-selector"
          className="grid grid-cols-3 gap-2"
        >
          {PALETTE_OPTIONS.map((opt) => {
            const active = palette === opt.id;
            const dots = isDarkActive ? opt.dotsDark : opt.dotsLight;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPalette(opt.id)}
                data-testid={`profile-palette-${opt.id}-button`}
                className={`min-h-[48px] rounded-[14px] p-2 flex flex-col items-center justify-start gap-2 transition-all m3-state ${
                  active
                    ? 'border-2 border-[var(--md-primary)] bg-primary-container/25 text-on-surface font-bold shadow-sm'
                    : 'border border-transparent bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface hover:border-[var(--md-outline-variant)] font-semibold'
                }`}
              >
                <span
                  className="w-full h-12 rounded-[8px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] flex items-center justify-center gap-1 px-1"
                  aria-hidden="true"
                >
                  {dots.map((hex, idx) => (
                    <span
                      key={idx}
                      className="w-3.5 h-3.5 rounded-full border border-[var(--md-outline)] shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <span className="text-[11px] leading-tight text-center">{opt.label}</span>
              </button>
            );
          })}

          {/* Kartu terakhir: + Buatanku */}
          <button
            type="button"
            role="radio"
            aria-checked={palette === 'custom'}
            onClick={openCustomPaletteSheet}
            data-testid="profile-palette-custom-button"
            className={`min-h-[48px] rounded-[14px] p-2 flex flex-col items-center justify-start gap-2 transition-all m3-state ${
              palette === 'custom'
                ? 'border-2 border-[var(--md-primary)] bg-primary-container/25 text-on-surface font-bold shadow-sm'
                : 'border border-transparent bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface hover:border-[var(--md-outline-variant)] font-semibold'
            }`}
          >
            {savedCustomLightDots ? (
              <span
                className="w-full h-12 rounded-[8px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] flex items-center justify-center gap-1 px-1"
                aria-hidden="true"
              >
                {savedCustomLightDots.map((hex, idx) => (
                  <span
                    key={idx}
                    className="w-3.5 h-3.5 rounded-full border border-[var(--md-outline)] shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
            ) : (
              <span
                className="w-full h-12 rounded-[8px] border border-dashed border-[var(--md-outline)] flex items-center justify-center text-on-surface-variant"
                aria-hidden="true"
              >
                <MaterialIcon name="add" className="text-[20px]" />
              </span>
            )}
            <span className="text-[11px] leading-tight text-center">+ Buatanku</span>
          </button>
        </div>
      </div>

      {/* Background Foto (diterapkan di Beranda & kartu identitas Profil) */}
      <div className="space-y-2 pt-1 border-t border-[var(--md-outline-variant)]/70">
        <div className="flex items-center justify-between px-0.5 pt-2">
          <p className="text-[12px] font-bold text-on-surface-variant">Background Foto</p>
          {homeBackground.imageDataUrl && (
            <span className="text-[11px] font-semibold text-primary">Aktif</span>
          )}
        </div>

        <input
          ref={bgFileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif,image/*"
          onChange={(e) => void handleBackgroundFileChange(e)}
          aria-label="Pilih foto latar"
          data-testid="profile-bg-file-input"
          className="hidden"
        />

        <div
          data-testid="profile-bg-controls"
          className="rounded-[18px] bg-[var(--sketch-soft)] p-3 space-y-3 border border-[var(--md-outline-variant)]/70"
        >
          {homeBackground.imageDataUrl ? (
            <div className="space-y-2.5">
              <div className="relative h-24 w-full rounded-[14px] overflow-hidden border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                <PhotoBackgroundLayers
                  background={homeBackground}
                  mode="preview"
                  testId="profile-bg-preview"
                  className="absolute inset-0 z-0"
                />
                <div className="relative z-10 h-full w-full p-2.5 flex items-end justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--glass-card-bg)] text-on-surface text-[11px] font-bold backdrop-blur-md shadow-sm">
                    Preview Beranda
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessingBg}
                  onClick={() => bgFileInputRef.current?.click()}
                  data-testid="profile-bg-upload-button"
                  className="flex-1 min-h-[38px] h-9 px-3 rounded-full bg-[var(--md-surface)] border border-[var(--md-outline-variant)] text-on-surface text-[12px] font-bold inline-flex items-center justify-center gap-1.5 m3-state disabled:opacity-60"
                >
                  <MaterialIcon name="photo_library" className="text-[16px] text-primary" />
                  <span>{isProcessingBg ? 'Memproses…' : 'Ganti foto'}</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessingBg}
                  onClick={() => void handleResetBackground()}
                  aria-label="Hapus foto dan reset latar ke polos"
                  data-testid="profile-bg-reset-button"
                  className="min-h-[38px] h-9 px-3 rounded-full bg-error-container/75 text-on-error-container text-[12px] font-bold inline-flex items-center justify-center gap-1.5 m3-state disabled:opacity-60"
                >
                  <MaterialIcon name="hide_image" className="text-[16px]" />
                  <span>Reset polos</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[var(--md-surface)] border border-[var(--md-outline-variant)] text-primary flex items-center justify-center shrink-0">
                  <MaterialIcon name="wallpaper" className="text-[18px]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-on-surface truncate">Latar polos</p>
                  <p className="text-[11px] text-on-surface-variant leading-snug">
                    Terapkan di Beranda &amp; kartu Profil
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isProcessingBg}
                onClick={() => bgFileInputRef.current?.click()}
                data-testid="profile-bg-upload-button"
                className="min-h-[38px] h-9 px-3.5 rounded-full bg-primary text-on-primary text-[12px] font-bold inline-flex items-center gap-1.5 shrink-0 shadow-sm m3-state disabled:opacity-60"
              >
                <MaterialIcon name="add_photo_alternate" className="text-[16px]" />
                <span>{isProcessingBg ? 'Memproses…' : 'Pilih foto'}</span>
              </button>
            </div>
          )}

          {bgUploadError && (
            <p role="alert" className="text-[11px] font-semibold text-error px-0.5">
              {bgUploadError}
            </p>
          )}

          {/* Slider Redupkan foto */}
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="profile-bg-dim-slider"
                className="text-[12px] font-bold text-on-surface"
              >
                Redupkan foto
              </label>
              <span className="text-[11px] font-bold tabular-nums text-on-surface-variant bg-[var(--md-surface)] px-2 py-0.5 rounded-full border border-[var(--md-outline-variant)]">
                {homeBackground.dimPercent}%
              </span>
            </div>
            <input
              id="profile-bg-dim-slider"
              type="range"
              min={0}
              max={HOME_BG_MAX_DIM}
              step={1}
              value={homeBackground.dimPercent}
              onChange={(e) =>
                void setHomeBackgroundSettings({ dimPercent: Number(e.target.value) })
              }
              aria-label="Redupkan foto"
              data-testid="profile-bg-dim-slider"
              className="w-full accent-[var(--md-primary)] cursor-pointer h-2"
            />
          </div>

          {/* Slider Blur foto untuk Beranda */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="profile-bg-blur-slider"
                className="text-[12px] font-bold text-on-surface"
              >
                Blur foto{' '}
                <span className="text-[11px] font-medium text-on-surface-variant">(Beranda)</span>
              </label>
              <span className="text-[11px] font-bold tabular-nums text-on-surface-variant bg-[var(--md-surface)] px-2 py-0.5 rounded-full border border-[var(--md-outline-variant)]">
                {homeBackground.blurPx}px
              </span>
            </div>
            <input
              id="profile-bg-blur-slider"
              type="range"
              min={0}
              max={HOME_BG_MAX_BLUR}
              step={1}
              value={homeBackground.blurPx}
              onChange={(e) =>
                void setHomeBackgroundSettings({ blurPx: Number(e.target.value) })
              }
              aria-label="Blur foto"
              data-testid="profile-bg-blur-slider"
              className="w-full accent-[var(--md-primary)] cursor-pointer h-2"
            />
            <p className="text-[10.5px] text-on-surface-variant leading-snug">
              Kartu identitas Profil otomatis memakai blur lembut agar info tetap jelas.
            </p>
          </div>

          {/* Toggle terpisah: Matte & Beralur */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              role="switch"
              aria-checked={homeBackground.matte}
              onClick={() => void setHomeBackgroundSettings({ matte: !homeBackground.matte })}
              data-testid="profile-bg-matte-toggle"
              className={`min-h-[42px] px-3 py-2 rounded-[14px] flex items-center justify-between gap-2 transition-all m3-state ${
                homeBackground.matte
                  ? 'border-2 border-[var(--md-primary)] bg-primary-container/30 text-on-surface font-bold shadow-sm'
                  : 'border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-on-surface-variant hover:text-on-surface font-semibold'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <MaterialIcon name="blur_on" className="text-[17px] shrink-0" />
                <span className="text-[12px] truncate">Matte</span>
              </span>
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 ${
                  homeBackground.matte ? 'bg-primary' : 'bg-[var(--md-outline)]'
                }`}
              />
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={homeBackground.grooved}
              onClick={() => void setHomeBackgroundSettings({ grooved: !homeBackground.grooved })}
              data-testid="profile-bg-grooved-toggle"
              className={`min-h-[42px] px-3 py-2 rounded-[14px] flex items-center justify-between gap-2 transition-all m3-state ${
                homeBackground.grooved
                  ? 'border-2 border-[var(--md-primary)] bg-primary-container/30 text-on-surface font-bold shadow-sm'
                  : 'border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-on-surface-variant hover:text-on-surface font-semibold'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <MaterialIcon name="view_week" className="text-[17px] shrink-0" />
                <span className="text-[12px] truncate">Beralur</span>
              </span>
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 ${
                  homeBackground.grooved ? 'bg-primary' : 'bg-[var(--md-outline)]'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const customPaletteBody = (
    <div className="space-y-4">
      {/* 3 Kartu Pemilih Warna Minimalis */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            {
              key: 'primary' as const,
              label: 'Utama',
              aria: 'Warna Utama',
              testId: 'custom-palette-primary-input',
              value: draftCustom.primary,
            },
            {
              key: 'secondary' as const,
              label: 'Pendamping',
              aria: 'Warna Pendamping',
              testId: 'custom-palette-secondary-input',
              value: draftCustom.secondary,
            },
            {
              key: 'highlight' as const,
              label: 'Sorot',
              aria: 'Warna Sorot',
              testId: 'custom-palette-highlight-input',
              value: draftCustom.highlight,
            },
          ] as const
        ).map((item) => (
          <label
            key={item.key}
            className="relative min-h-[48px] rounded-2xl bg-[var(--sketch-soft)] p-2 flex flex-col items-center gap-1.5 cursor-pointer hover:ring-1 hover:ring-[var(--md-outline)] transition-all"
          >
            <input
              type="color"
              value={item.value}
              onChange={(e) =>
                updateDraftCustom({
                  ...draftCustom,
                  [item.key]: e.target.value.toUpperCase(),
                })
              }
              aria-label={item.aria}
              data-testid={item.testId}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <span
              className="w-full h-11 rounded-[8px] border border-black/10 shadow-inner"
              style={{ backgroundColor: item.value }}
              aria-hidden="true"
            />
            <span className="text-[12px] font-bold text-on-surface leading-tight">
              {item.label}
            </span>
          </label>
        ))}
      </div>

      {/* Pilihan Latar */}
      <div className="space-y-2">
        <p className="text-[12px] font-bold text-on-surface-variant px-0.5">Latar</p>
        <div role="radiogroup" aria-label="Pilih nuansa latar" className="grid grid-cols-2 gap-2">
          {TINT_OPTIONS.map((opt) => {
            const active = draftCustom.tint === opt.id;
            const swatchBg =
              opt.id === 'ikut'
                ? `color-mix(in srgb, ${draftCustom.primary} ${isDarkActive ? '34%' : '26%'}, ${isDarkActive ? '#141416' : '#FFFFFF'})`
                : isDarkActive
                  ? opt.swatchDark
                  : opt.swatchLight;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => updateDraftCustom({ ...draftCustom, tint: opt.id })}
                data-testid={`custom-palette-tint-${opt.id}`}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-[12px] inline-flex items-center gap-2 transition-all m3-state ${
                  active
                    ? 'border border-primary ring-1 ring-primary bg-[var(--sketch-paper)] text-on-surface font-bold shadow-sm'
                    : 'border border-transparent bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface hover:border-[var(--md-outline-variant)] font-semibold'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-[var(--md-outline)] shrink-0"
                  style={{ backgroundColor: swatchBg }}
                  aria-hidden="true"
                />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {previewCustomResult.adjusted && (
        <p
          data-testid="custom-palette-adjusted-note"
          className="text-[12px] text-on-surface-variant flex items-center gap-1.5 px-0.5"
        >
          <MaterialIcon name="auto_fix_high" className="text-[15px] text-primary shrink-0" />
          <span>Warna disesuaikan agar teks tetap terbaca</span>
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--md-outline-variant)]/60">
        <button
          type="button"
          onClick={() => updateDraftCustom(DEFAULT_CUSTOM_PALETTE)}
          data-testid="custom-palette-reset-button"
          className="h-10 px-3 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-[var(--sketch-soft)] text-[12px] font-bold inline-flex items-center gap-1 transition-colors m3-state"
        >
          <MaterialIcon name="restart_alt" className="text-[16px]" />
          <span>Atur ulang</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cancelCustomPaletteSheet}
            data-testid="custom-palette-cancel-button"
            className="min-h-[44px] h-10 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[13px] font-bold m3-state"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={saveCustomPaletteSheet}
            data-testid="custom-palette-save-button"
            className="min-h-[44px] h-10 px-5 rounded-full bg-primary text-on-primary text-[13px] font-bold shadow-sm m3-state"
          >
            Simpan
          </button>
        </div>
      </div>
    </div>
  );

  const profilContent = (
    <>
      {/* Kartu identitas pengguna */}
      <section
        data-testid="profile-identity-card"
        className={`soft-card relative overflow-hidden w-full p-5 flex flex-col items-center text-center gap-3 ${
          homeBackground.imageDataUrl ? 'bg-[var(--sketch-paper)]' : 'bg-[var(--accent-mint)]'
        }`}
      >
        {homeBackground.imageDataUrl && (
          <PhotoBackgroundLayers
            background={homeBackground}
            mode="profil"
            testId="profil-identity-photo-bg"
            className="absolute inset-0 z-0"
          />
        )}
        <div className="relative z-10 flex flex-col items-center gap-3 min-w-0 w-full">
          <div className="relative">
            <div className="w-20 h-20 rounded-full bg-[var(--sketch-paper)] text-primary ring-4 ring-[var(--sketch-paper)] shadow-[var(--elevation-card)] flex items-center justify-center shrink-0 overflow-hidden">
              {googlePhotoUrl ? (
                <img
                  src={googlePhotoUrl}
                  alt="Foto profil"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <MaterialIcon name="person" className="text-[32px]" />
              )}
            </div>
            {googleConnected && isOnline && syncStatus === 'perlu-login' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGoogleAuth('refresh')}
                aria-label="Perbarui sesi Google"
                title="Sesi Google berakhir · Ketuk untuk perbarui"
                data-testid="profile-avatar-session-badge"
                className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[var(--accent-coral)] text-white ring-2 ring-[var(--sketch-paper)] flex items-center justify-center shadow-sm active:scale-95 transition-transform disabled:opacity-60"
              >
                <MaterialIcon name={isBusy ? 'sync' : 'key_off'} className={`text-[15px] ${isBusy ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
          <div className="space-y-0.5 min-w-0 max-w-full">
            <h2 className="text-[20px] leading-[26px] font-extrabold text-on-surface truncate">
              {googleConnected && googleName ? googleName : 'Pengguna Mindnotes'}
            </h2>
            <p className="m3-body-medium text-on-surface-variant truncate">
              {googleConnected
                ? googleEmail || 'Terhubung ke Google Drive & Sheets'
                : `Penyimpanan lokal aktif · ${catatanList.length} catatan tersimpan`}
            </p>
          </div>
        </div>

        {pinEnabled && (
          <button
            type="button"
            onClick={lockApp}
            data-testid="profile-lock-app-button"
            className="relative z-10 h-10 px-5 rounded-full bg-[var(--sketch-paper)] text-on-surface text-[13px] font-bold inline-flex items-center justify-center gap-2 shadow-[var(--elevation-card)]"
          >
            <MaterialIcon name="lock" className="text-[19px]" />
            <span>Kunci sekarang</span>
          </button>
        )}
      </section>

      <MoodInsightsCard />

      {/* Section: Akun & Sinkronisasi */}
      <div className="space-y-2 pt-1">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Akun &amp; Sinkronisasi
        </h3>
        <section className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden">
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    googleConnected && isOnline && syncStatus === 'perlu-login'
                      ? 'bg-[var(--accent-pink)] text-[var(--accent-coral)]'
                      : 'bg-[var(--accent-mint)] text-primary'
                  }`}
                >
                  <MaterialIcon
                    name={
                      !googleConnected
                        ? 'cloud_done'
                        : !isOnline
                          ? 'cloud_off'
                          : syncStatus === 'perlu-login'
                            ? 'key_off'
                            : syncStatus === 'menyinkron'
                              ? 'sync'
                              : 'cloud_done'
                    }
                    className={`text-[20px] ${syncStatus === 'menyinkron' ? 'animate-spin' : ''}`}
                  />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-on-surface">Google Drive &amp; Sheets</p>
                  <p className="text-[12px] text-on-surface-variant truncate">
                    {googleConnected ? syncMessage : 'Cadangkan & selaraskan catatan otomatis'}
                  </p>
                </div>
              </div>
              {googleConnected && isOnline && syncStatus === 'perlu-login' ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGoogleAuth('refresh')}
                  data-testid="refresh-google-session-button"
                  className="h-7 px-2.5 rounded-full bg-[var(--accent-pink)] text-[var(--accent-coral)] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 m3-state disabled:opacity-45"
                >
                  <MaterialIcon name={isBusy ? 'sync' : 'refresh'} className={`text-[13px] ${isBusy ? 'animate-spin' : ''}`} />
                  <span>{isBusy ? 'Memperbarui…' : 'Perbarui sesi'}</span>
                </button>
              ) : googleConnected && syncStatus === 'menyinkron' ? (
                <span className="text-[11px] font-bold text-primary bg-primary-container/60 px-2.5 py-0.5 rounded-full shrink-0 inline-flex items-center gap-1">
                  <span>Menyinkron…</span>
                </span>
              ) : googleConnected && !isOnline ? (
                <span className="text-[11px] font-bold text-on-surface-variant bg-[var(--sketch-soft)] px-2.5 py-0.5 rounded-full shrink-0">
                  Offline
                </span>
              ) : spreadsheetId ? (
                <span className="text-[11px] font-bold text-primary bg-primary-container/60 px-2.5 py-0.5 rounded-full shrink-0">
                  Otomatis
                </span>
              ) : null}
            </div>

            {accountError && (
              <p role="alert" className="rounded-2xl bg-error-container text-on-error-container px-3 py-2 text-[12px]">
                {accountError}
              </p>
            )}

            {!googleConnected ? (
              <div>
                <button
                  type="button"
                  disabled={isBusy || !isOnline}
                  onClick={() => void handleGoogleAuth('connect')}
                  data-testid="profile-connect-google-button"
                  className="h-9 px-4 rounded-full bg-primary text-on-primary text-[13px] font-bold inline-flex items-center gap-1.5 m3-state disabled:opacity-45"
                >
                  <MaterialIcon name="login" className="text-[17px]" />
                  <span>{isBusy ? 'Menghubungkan…' : 'Masuk dengan Google'}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 w-full">
                <WeeklyRecapButton />

                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(true)}
                  title="Putuskan akun Google"
                  data-testid="profile-disconnect-google-button"
                  className="w-full h-9 px-2 rounded-full bg-error-container text-error text-[12px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap m3-state"
                >
                  <MaterialIcon name="logout" className="text-[15px] shrink-0" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>

          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[var(--accent-sky)] text-[var(--accent-teal-deep)] flex items-center justify-center shrink-0">
                  <MaterialIcon name="archive" className="text-[20px]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-on-surface">Cadangan Lokal (.json)</p>
                  <p className="text-[12px] text-on-surface-variant">
                    {totalLocalNotes} catatan lokal
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={backupBusy !== 'idle'}
                  onClick={() => void handleExportBackup()}
                  data-testid="profile-export-backup-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[12px] font-bold inline-flex items-center gap-1.5 m3-state disabled:opacity-45"
                >
                  <MaterialIcon name="download" className="text-[16px] text-primary" />
                  <span>{backupBusy === 'export' ? 'Menyiapkan…' : 'Ekspor'}</span>
                </button>

                <button
                  type="button"
                  disabled={backupBusy !== 'idle'}
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="profile-import-backup-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[12px] font-bold inline-flex items-center gap-1.5 m3-state disabled:opacity-45"
                >
                  <MaterialIcon name="upload_file" className="text-[16px] text-secondary" />
                  <span>{backupBusy === 'import' ? 'Memvalidasi…' : 'Impor'}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  aria-label="Pilih berkas cadangan JSON"
                  onChange={(event) => void handleImportFileChange(event)}
                />
              </div>
            </div>

            {backupFeedback && (
              <div
                role="status"
                className={`rounded-2xl px-3.5 py-2 flex items-start gap-2 text-[12px] ${
                  backupFeedback.ok
                    ? 'bg-primary-container/80 text-on-primary-container'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                <MaterialIcon
                  name={backupFeedback.ok ? 'check_circle' : 'error_outline'}
                  className="text-[17px] shrink-0 mt-0.5"
                />
                <span className="flex-1">{backupFeedback.message}</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Section: Tampilan */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Tampilan
        </h3>
        <section
          aria-label="Pengaturan tampilan"
          className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden"
        >
          {/* Tema & Palet Warna (membuka Bottom Sheet Tampilan) */}
          <button
            type="button"
            onClick={() => setAppearanceSheetOpen(true)}
            data-testid="profile-appearance-trigger"
            className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left m3-state hover:bg-[var(--sketch-soft)]/50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[var(--accent-pink)] text-[var(--accent-coral)] flex items-center justify-center shrink-0">
                <MaterialIcon name="palette" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Tampilan</p>
                <p className="text-[12px] text-on-surface-variant truncate">
                  {activeThemeOption.label} · {activePaletteLabel}
                  {homeBackground.imageDataUrl ? ' · Foto' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="flex items-center gap-1" aria-hidden="true">
                {activePaletteDots.map((hex, idx) => (
                  <span
                    key={idx}
                    className="w-3.5 h-3.5 rounded-full border border-[var(--md-outline)] shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
              <MaterialIcon name="chevron_right" className="text-[20px] text-on-surface-variant" />
            </div>
          </button>

          {/* Skala UI & Ukuran Teks */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[var(--accent-mint)] text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="format_size" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Skala UI &amp; Ukuran Teks</p>
                <p className="text-[12px] text-on-surface-variant">
                  {getUiScaleOption(uiScale).description}
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Pilih skala tampilan dan ukuran teks"
              data-testid="profile-ui-scale-selector"
              className="grid grid-cols-3 gap-1 bg-[var(--sketch-soft)] p-1 rounded-full"
            >
              {UI_SCALE_OPTIONS.map((opt) => {
                const active = uiScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void setUiScale(opt.id)}
                    data-testid={`profile-ui-scale-${opt.id}-button`}
                    className={`h-9 px-2.5 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors m3-state ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <MaterialIcon name={opt.icon} className="text-[17px]" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Section: Kustomisasi Beranda */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Kustomisasi Beranda
        </h3>
        <section
          aria-label="Kustomisasi Beranda"
          className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden"
        >
          {/* Visibilitas Kartu Kalender */}
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[var(--accent-sky)] text-[var(--accent-teal-deep)] flex items-center justify-center shrink-0">
                <MaterialIcon name="calendar_month" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Jadwal Google Kalender</p>
                <p className="text-[12px] text-on-surface-variant">
                  {showCalendarCard ? 'Tampil di Beranda' : 'Disembunyikan'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={showCalendarCard}
              aria-label={
                showCalendarCard ? 'Sembunyikan kartu kalender' : 'Tampilkan kartu kalender'
              }
              data-testid="profile-calendar-toggle"
              onClick={() => void setShowCalendarCard(!showCalendarCard)}
              className={`relative w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                showCalendarCard ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  showCalendarCard ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Visibilitas & Pilihan Kartu Beranda (Motivasi | Ayat harian) */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[var(--accent-yellow-soft)] text-on-surface flex items-center justify-center shrink-0">
                  <MaterialIcon
                    name={berandaKartuMode === 'ayat' ? 'menu_book' : 'auto_awesome'}
                    className="text-[20px]"
                  />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold text-on-surface">
                    {berandaKartuMode === 'ayat' ? 'Ayat Harian' : 'Kata Motivasi Harian'}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    {showMotivationCard ? 'Tampil di Beranda' : 'Disembunyikan'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={showMotivationCard}
                aria-label={
                  showMotivationCard ? 'Sembunyikan kartu Beranda' : 'Tampilkan kartu Beranda'
                }
                data-testid="profile-motivation-toggle"
                onClick={() => void setShowMotivationCard(!showMotivationCard)}
                className={`relative w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                  showMotivationCard ? 'bg-primary' : 'bg-surface-container-highest'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    showMotivationCard ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[12px] font-bold text-on-surface-variant px-0.5">
                Kartu Beranda
              </p>
              <div
                role="group"
                aria-label="Pilih mode kartu Beranda"
                data-testid="profile-beranda-kartu-selector"
                className="grid grid-cols-2 gap-1 bg-[var(--sketch-soft)] p-1 rounded-full"
              >
                {(
                  [
                    { id: 'motivasi', label: 'Motivasi', icon: 'auto_awesome' },
                    { id: 'ayat', label: 'Ayat harian', icon: 'menu_book' },
                  ] as const
                ).map((opt) => {
                  const active = berandaKartuMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => void setBerandaKartuMode(opt.id)}
                      data-testid={`profile-beranda-kartu-${opt.id}-button`}
                      className={`h-9 px-3 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors m3-state ${
                        active
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <MaterialIcon name={opt.icon} className="text-[16px]" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Section: Keamanan */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Keamanan
        </h3>
        <section
          data-testid="profile-pin-security-card"
          className="soft-card w-full bg-[var(--sketch-paper)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name={pinEnabled ? 'lock' : 'lock_open'} className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-on-surface">Kunci Aplikasi (PIN)</p>
                <p className="text-[12px] text-on-surface-variant">
                  {pinEnabled
                    ? `Aktif · ${getAutoLockOption(autoLockTimeout).label}`
                    : 'Nonaktif · Buka tanpa PIN'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={pinEnabled}
              aria-label={pinEnabled ? 'Nonaktifkan Kunci PIN' : 'Aktifkan Kunci PIN'}
              data-testid="profile-pin-toggle"
              onClick={() => openPinDialog(pinEnabled ? 'disable' : 'enable')}
              className={`relative w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                pinEnabled ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  pinEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {pinEnabled && (
            <div className="space-y-2.5 pt-1">
              <div
                role="group"
                aria-label="Pilih durasi penguncian otomatis"
                data-testid="profile-autolock-selector"
                className="grid grid-cols-2 gap-1.5 bg-[var(--sketch-soft)] p-1.5 rounded-3xl"
              >
                {AUTO_LOCK_OPTIONS.map((opt) => {
                  const active = autoLockTimeout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => void setAutoLockTimeout(opt.id)}
                      data-testid={`profile-autolock-${opt.id}-button`}
                      className={`h-9 px-3 rounded-full text-[12px] font-bold transition-colors m3-state ${
                        active
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPinDialog('change')}
                  data-testid="profile-change-pin-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[12px] font-bold inline-flex items-center gap-1.5 m3-state"
                >
                  <MaterialIcon name="pin" className="text-[16px] text-primary" />
                  <span>Ganti PIN</span>
                </button>
                <button
                  type="button"
                  onClick={lockApp}
                  data-testid="profile-security-lock-button"
                  className="h-9 px-3.5 rounded-full bg-[var(--accent-mint)] text-[var(--md-on-primary-container)] text-[12px] font-bold inline-flex items-center gap-1.5 m3-state"
                >
                  <MaterialIcon name="lock" className="text-[16px]" />
                  <span>Kunci sekarang</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Section: Data & Aplikasi */}
      <div className="space-y-2">
        <h3 className="px-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-surface-variant">
          Data &amp; Aplikasi
        </h3>
        <section
          aria-label="Data dan info aplikasi"
          className="soft-card w-full bg-[var(--sketch-paper)] divide-y divide-[var(--md-outline-variant)] overflow-hidden"
        >
          {/* Baku (UI sementara Tahap 9) */}
          <button
            type="button"
            onClick={openBaku}
            data-testid="profile-open-baku-button"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-[var(--accent-yellow-soft)] text-on-surface flex items-center justify-center shrink-0">
              <MaterialIcon name="egg" className="text-[20px]" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-extrabold text-on-surface">Baku</span>
              <span className="block text-[12px] text-on-surface-variant">
                Buku poin, cookies &amp; status telur
              </span>
            </span>
            <MaterialIcon name="chevron_right" className="text-on-surface-variant shrink-0" />
          </button>

          {/* Arsip */}
          <button
            type="button"
            onClick={openArsip}
            data-testid="profile-setting-arsip-button"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="archive" className="text-[20px]" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-extrabold text-on-surface">Arsip</span>
              <span className="block text-[12px] text-on-surface-variant">
                {arsipList.length === 0
                  ? 'Kosong'
                  : `${arsipList.length} catatan diarsipkan`}
              </span>
            </span>
            <MaterialIcon name="chevron_right" className="text-on-surface-variant shrink-0" />
          </button>

          {/* Sampah */}
          <button
            type="button"
            onClick={openSampah}
            data-testid="profile-setting-sampah-button"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-tertiary-container text-tertiary flex items-center justify-center shrink-0">
              <MaterialIcon name="delete_outline" className="text-[20px]" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-extrabold text-on-surface">Sampah</span>
              <span className="block text-[12px] text-on-surface-variant">
                {sampahList.length === 0
                  ? 'Kosong'
                  : `${sampahList.length} catatan di Sampah`}
              </span>
            </span>
            <MaterialIcon name="chevron_right" className="text-on-surface-variant shrink-0" />
          </button>

          {/* Tentang Mindnotes */}
          <div
            data-testid="profile-setting-tentang-aplikasi-button"
            className="w-full px-4 py-3.5 flex items-start gap-3 text-left"
          >
            <span className="w-9 h-9 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center shrink-0 mt-0.5">
              <MaterialIcon name="info" className="text-[20px]" />
            </span>
            <span className="flex-1 min-w-0 space-y-1">
              <span className="block text-[15px] font-extrabold text-on-surface">Tentang Mindnotes</span>
              <span className="block text-[12px] text-on-surface-variant">
                Versi 0.6.0 · {catatanList.length} aktif · {arsipList.length} arsip
              </span>
              <span
                data-testid="profile-tentang-sumber-ayat"
                className="block text-[11.5px] leading-relaxed text-on-surface-variant"
              >
                Sumber teks Arab &amp; terjemahan Ayat Harian: Kementerian Agama RI melalui{' '}
                <span className="font-semibold text-on-surface">equran.id API v1</span> (konten
                terbuka untuk penggunaan edukasi dan non-komersial).
              </span>
            </span>
          </div>
        </section>
      </div>

      {/* Dialog konfirmasi keluar akun Google */}
      {confirmDisconnect && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 tablet:p-6 bg-scrim/30 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-dialog-title"
        >
          <div className="sketch-dialog w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-[var(--sketch-paper)] text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
            <h2 id="disconnect-dialog-title" className="m3-title-large font-semibold">
              Keluar dari akun Google?
            </h2>
            <p className="m3-body-medium text-on-surface-variant">
              Tindakan ini hanya memutuskan tautan sesi di perangkat ini. Catatan lokal maupun data
              di Google Drive dan Google Sheets tidak akan dihapus.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDisconnect(false)}
                data-testid="disconnect-cancel-button"
                className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDisconnect(false);
                  void disconnectGoogleAccount();
                }}
                data-testid="disconnect-confirm-button"
                className="m3-label-large bg-error-container text-on-error-container px-5 h-12 rounded-full m3-state"
              >
                Keluar akun
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Pengaturan PIN 6 angka (Aktifkan / Ganti / Nonaktifkan) */}
      {pinDialogMode !== 'closed' && (
        <div
          style={isKeyboardOpen ? { paddingBottom: keyboardHeight + 12 } : undefined}
          className="fixed inset-0 z-50 flex items-end tablet:items-center justify-center p-3 tablet:p-6 bg-scrim/30 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-dialog-title"
          data-testid="profile-pin-dialog"
        >
          <div
            style={{ maxHeight: Math.max(240, viewportHeight - 24) }}
            className="sketch-dialog w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl bg-[var(--sketch-paper)] text-on-surface p-5 tablet:p-6 shadow-[var(--elevation-dialog)] space-y-4"
          >
            <h2 id="pin-dialog-title" className="m3-title-large font-semibold">
              {pinDialogMode === 'enable'
                ? 'Aktifkan Kunci PIN'
                : pinDialogMode === 'disable'
                  ? 'Nonaktifkan Kunci PIN'
                  : 'Ganti PIN 6 angka'}
            </h2>
            <p className="m3-body-medium text-on-surface-variant">
              {pinDialogMode === 'enable'
                ? 'Buat PIN 6 angka untuk mengunci catatanmu saat aplikasi dibuka.'
                : pinDialogMode === 'disable'
                  ? 'Masukkan PIN saat ini untuk menonaktifkan kunci layar aplikasi.'
                  : 'Masukkan PIN saat ini lalu tentukan PIN 6 angka baru.'}
            </p>

            <div className="space-y-3">
              {(pinDialogMode === 'change' || pinDialogMode === 'disable') && (
                <label className="block space-y-1">
                  <span className="m3-label-medium text-on-surface-variant">PIN saat ini</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="current-password"
                    value={currentPin}
                    data-testid="pin-dialog-current-input"
                    onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full h-12 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </label>
              )}

              {(pinDialogMode === 'enable' || pinDialogMode === 'change') && (
                <>
                  <label className="block space-y-1">
                    <span className="m3-label-medium text-on-surface-variant">PIN baru (6 angka)</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={newPin}
                      data-testid="pin-dialog-new-input"
                      onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full h-12 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="m3-label-medium text-on-surface-variant">
                      Ulangi PIN baru
                    </span>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={confirmNewPin}
                      data-testid="pin-dialog-confirm-input"
                      onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                      onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full h-12 px-4 rounded-full bg-[var(--sketch-soft)] text-on-surface tracking-[0.35em] text-center font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </label>
                </>
              )}
            </div>

            {pinError && (
              <p role="alert" className="m3-body-medium bg-error-container text-on-error-container px-3.5 py-2 rounded-2xl">
                {pinError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={pinBusy}
                onClick={() => setPinDialogMode('closed')}
                data-testid="pin-dialog-cancel-button"
                className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={pinBusy}
                onClick={() => void handleSubmitPinDialog()}
                data-testid="pin-dialog-submit-button"
                className={`m3-label-large px-5 h-12 rounded-full m3-state disabled:opacity-45 ${
                  pinDialogMode === 'disable'
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-primary text-on-primary'
                }`}
              >
                {pinBusy
                  ? 'Menyimpan…'
                  : pinDialogMode === 'disable'
                    ? 'Nonaktifkan PIN'
                    : 'Simpan PIN'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet Pengaturan Tampilan (Tema & Palet Warna) — khusus mobile */}
      {!isPane &&
        appearanceSheetOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 bg-scrim/25 transition-opacity"
              onClick={() => setAppearanceSheetOpen(false)}
              aria-hidden="true"
            />
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Pengaturan tema dan palet warna"
              data-testid="profile-appearance-sheet"
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-dialog)] border-t border-[var(--md-outline-variant)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[75dvh] overflow-y-auto overscroll-contain animate-panel-pop"
            >
              <div className="w-full max-w-[640px] mx-auto space-y-4">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                  <span aria-hidden="true" />
                  <h2 className="text-[15px] font-extrabold text-on-surface text-center">
                    Tampilan
                  </h2>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setAppearanceSheetOpen(false)}
                      aria-label="Tutup panel tampilan"
                      data-testid="profile-appearance-sheet-close"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] transition-colors"
                    >
                      <MaterialIcon name="check" className="text-[20px]" />
                    </button>
                  </div>
                </div>

                {appearanceSheetBody}
              </div>
            </section>
          </>,
          document.body,
        )}

      {/* Bottom Sheet Palet Buatan Sendiri — khusus mobile */}
      {!isPane &&
        customSheetOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 bg-scrim/25 transition-opacity"
              onClick={cancelCustomPaletteSheet}
              aria-hidden="true"
            />
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Buat palet warna sendiri"
              data-testid="profile-custom-palette-sheet"
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-[var(--sketch-paper)] text-on-surface shadow-[var(--elevation-dialog)] border-t border-[var(--md-outline-variant)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[82dvh] overflow-y-auto overscroll-contain animate-panel-pop"
            >
              <div className="w-full max-w-[640px] mx-auto space-y-4">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                  <span aria-hidden="true" />
                  <h2 className="text-[15px] font-extrabold text-on-surface text-center">
                    Palet Buatan Sendiri
                  </h2>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={cancelCustomPaletteSheet}
                      aria-label="Batal membuat palet"
                      data-testid="profile-custom-palette-close"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] transition-colors"
                    >
                      <MaterialIcon name="close" className="text-[20px]" />
                    </button>
                  </div>
                </div>

                {customPaletteBody}
              </div>
            </section>
          </>,
          document.body,
        )}
    </>
  );

  if (isPane) {
    return (
      <div className="relative h-full w-full flex flex-col overflow-hidden text-on-surface">
        {appearanceSheetOpen ? (
          <section
            role="dialog"
            aria-modal="false"
            aria-label="Pengaturan tema dan palet warna"
            data-testid="profile-appearance-sheet"
            className="h-full w-full flex flex-col overflow-hidden bg-[var(--md-surface)] animate-pane-content"
          >
            <header className="px-4 py-3 border-b border-[var(--md-outline-variant)]/70 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setAppearanceSheetOpen(false)}
                  aria-label="Kembali ke Profil"
                  className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] active:scale-95 transition-all shrink-0"
                >
                  <MaterialIcon name="arrow_back" className="text-[20px]" />
                </button>
                <h2 className="text-[16px] font-extrabold text-on-surface truncate">Tampilan</h2>
              </div>
              <button
                type="button"
                onClick={() => setAppearanceSheetOpen(false)}
                aria-label="Tutup panel tampilan"
                data-testid="profile-appearance-sheet-close"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] active:scale-95 transition-all shrink-0"
              >
                <MaterialIcon name="check" className="text-[20px]" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 pb-6">
              <div className="soft-card w-full bg-[var(--sketch-paper)] p-4">
                {appearanceSheetBody}
              </div>
            </div>
          </section>
        ) : customSheetOpen ? (
          <section
            role="dialog"
            aria-modal="false"
            aria-label="Buat palet warna sendiri"
            data-testid="profile-custom-palette-sheet"
            className="h-full w-full flex flex-col overflow-hidden bg-[var(--md-surface)] animate-pane-content"
          >
            <header className="px-4 py-3 border-b border-[var(--md-outline-variant)]/70 flex items-center justify-between gap-3 shrink-0">
              <h2 className="text-[16px] font-extrabold text-on-surface truncate">
                Palet Buatan Sendiri
              </h2>
              <button
                type="button"
                onClick={cancelCustomPaletteSheet}
                aria-label="Batal membuat palet"
                data-testid="profile-custom-palette-close"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] active:scale-95 transition-all shrink-0"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 pb-6">
              <div className="soft-card w-full bg-[var(--sketch-paper)] p-4">
                {customPaletteBody}
              </div>
            </div>
          </section>
        ) : (
          <>
            <header className="px-4 py-3 border-b border-[var(--md-outline-variant)]/70 flex items-center justify-between gap-3 shrink-0">
              <h2 className="text-[16px] font-extrabold text-on-surface">Profil &amp; Pengaturan</h2>
              <button
                type="button"
                onClick={() => setActiveTab('beranda')}
                aria-label="Tutup panel profil"
                data-testid="profile-pane-close-button"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-[var(--sketch-soft)] active:scale-95 transition-all"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-4 pb-6">
              {profilContent}
            </div>
          </>
        )}
      </div>
    );
  }

  return <div className="w-full min-w-0 space-y-4 max-w-2xl mx-auto">{profilContent}</div>;
}
