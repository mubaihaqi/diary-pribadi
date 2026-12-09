import {
  clearCalendarData,
  fetchTodayTomorrowSchedule,
  getUsableCalendarToken,
  hasCalendarBeenEnabled,
} from '../google/calendarService';
import {
  DEFAULT_KOLEKSI,
  MAX_KOLEKSI,
  MAX_NAMA_KOLEKSI,
  createKoleksiId,
  loadKoleksiState,
  persistKoleksiState,
  resolveDefaultKoleksiForNewNote,
  unionKoleksi,
} from '../db/koleksiRepo';
import type { KoleksiItem, WarnaCatatan } from '../db/database';
import { create } from 'zustand';
import { ensureSubViewHistoryEntry } from '../utils/historyNavigation';
import {
  archiveCatatanBatch,
  listActiveCatatan,
  listAllCatatanForBackup,
  listArchivedCatatan,
  listDeletedCatatan,
  mergeImportedCatatanWithOutbox,
  moveCatatanKoleksiBatch,
  moveCatatanToTrash,
  purgeCatatan as purgeCatatanRecord,
  restoreCatatanFromTrash,
  saveCatatan,
  trashCatatanBatch,
  unarchiveCatatanRecord,
  updateCatatanLampiranOnly,
  type SaveCatatanInput,
} from '../db/catatanRepo';
import {
  buildBackupPayload,
  MAX_BACKUP_FILE_BYTES,
  parseAndValidateBackupJson,
  triggerJsonDownload,
} from '../utils/backupUtils';
import {
  db,
  deleteMetaValue,
  getMetaValue,
  META_KEYS,
  setMetaValue,
  type CatatanRecord,
  type PoinRecord,
} from '../db/database';
import { cacheDownloadedMediaBlob, softDeleteMediaForCatatan } from '../db/mediaRepo';
import {
  batalkanPoinMakanBelumTerkirim,
  beriPoinCatatanJikaLayak,
  buatPoinMakanTransaksi,
  listSemuaPoin,
  mergeImportedPoinWithOutbox,
} from '../db/poinRepo';
import {
  clearActiveAccessToken,
  getActiveAccessToken,
  getActiveAccessTokenExpiresAt,
  requestGoogleAccessToken,
  revokeAndClearAccessToken,
  trySilentGoogleTokenRefresh,
} from '../google/gisAuth';
import {
  downloadDriveMediaBlob,
  fetchGoogleServerNowIso,
  fetchGoogleUserProfile,
  GoogleApiError,
} from '../google/driveSheetsService';
import {
  enqueueSettingSync,
  initializeGoogleConnection,
  pushPinHashToRemoteSettings,
  runFullSync,
  type SyncHealthStatus,
} from '../sync/syncEngine';
import {
  bisaBeriMakan,
  bisaMulaiTelur,
  persediaan as hitungPersediaanBaku,
  PESAN_BAKU_BUTUH_INTERNET,
} from '../utils/bakuLogika';
import { hashPin, verifyPin } from '../utils/pinCrypto';
import {
  applyUiScaleToDocument,
  parseUiScale,
  readCachedUiScale,
  writeCachedUiScale,
  type UiScalePreference,
} from '../utils/uiScale';
import {
  applyCustomPalette,
  applyPaletteToDocument,
  parsePalette,
  readCachedCustomPalette,
  readCachedPalette,
  writeCachedPalette,
  type PalettePreference,
} from '../utils/palette';
import { DEFAULT_CUSTOM_PALETTE, type CustomPaletteInput } from '../theme/customPalette';
import {
  DEFAULT_HOME_BACKGROUND,
  DEFAULT_HOME_BACKGROUND_SETTINGS,
  isValidBackgroundDataUrl,
  normalizeHomeBackgroundSettings,
  parseHomeBackgroundSettings,
  processBackgroundImageFile,
  type HomeBackgroundSettings,
  type HomeBackgroundState,
} from '../utils/homeBackground';
import {
  getAutoLockOption,
  getCooldownRemainingSeconds,
  parseAutoLockTimeout,
  registerFailedPinAttempt,
  shouldAutoLock,
  type AutoLockTimeoutOption,
} from '../utils/pinLockPolicy';
import { getTodayIsoDate } from '../utils/tanggal';

export type TabUtama = 'beranda' | 'profil';
export type FilterKategori = 'Semua' | 'Lihat' | 'Dengar' | 'Tulis' | 'Makan';
export type ModeTampilanBeranda = 'grid' | 'list' | 'kalender';
export type BerandaKartuMode = 'motivasi' | 'ayat';
export type AuthStage = 'loading' | 'onboarding' | 'setup-pin' | 'locked' | 'unlocked';
export type ThemePreference = 'light' | 'dark' | 'system';
export type { PalettePreference, UiScalePreference };

export type ActiveScreen =
  | { name: 'main' }
  | {
      name: 'editor';
      catatanId: string | null;
      initialMode: 'lihat' | 'edit';
      defaultDate?: string;
      /** Judul awal, mis. saat membuat catatan dari acara Google Calendar. */
      defaultTitle?: string;
      /** Tag/koleksi default yang otomatis dipilih dari filter aktif di Beranda. */
      defaultKoleksiId?: string | null;
    }
  | { name: 'search' }
  | { name: 'arsip' }
  | { name: 'sampah' }
  | { name: 'baku' };

export interface SnackbarState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface AppState {
  authStage: AuthStage;
  pinHash: string | null;
  pinEnabled: boolean;
  autoLockTimeout: AutoLockTimeoutOption;
  failedAttempts: number;
  cooldownUntil: number;
  lastBackgroundAt: number | null;

  googleConnected: boolean;
  googleEmail: string;
  googleName: string;
  googlePhotoUrl: string;
  spreadsheetId: string | null;

  syncStatus: SyncHealthStatus;
  syncMessage: string;
  outboxCount: number;
  lastSyncAt: string | null;
  syncDialogOpen: boolean;

  activeTab: TabUtama;
  activeScreen: ActiveScreen;
  filterKategori: FilterKategori;
  koleksiList: KoleksiItem[];
  /** `null` = semua koleksi. */
  filterKoleksiId: string | null;
  modeTampilan: ModeTampilanBeranda;
  selectedCalendarDate: string;
  showCalendarCard: boolean;
  showMotivationCard: boolean;
  berandaKartuMode: BerandaKartuMode;
  themeMode: ThemePreference;
  palette: PalettePreference;
  customPalette: CustomPaletteInput | null;
  homeBackground: HomeBackgroundState;
  uiScale: UiScalePreference;
  isOnline: boolean;
  snackbar: SnackbarState | null;

  catatanList: CatatanRecord[];
  arsipList: CatatanRecord[];
  sampahList: CatatanRecord[];
  bakuPoinList: PoinRecord[];
  bakuMulaiPada: string | null;
  isBakuBusy: boolean;
  isLoadingNotes: boolean;
  mediaVersion: number;
  mediaUploadProgress: Record<string, number>;

  initializeApp: () => Promise<void>;
  skipOnboardingLocal: () => Promise<void>;
  connectGoogleAccount: (options?: { fromOnboarding?: boolean }) => Promise<void>;
  refreshGoogleSessionAndSync: () => Promise<void>;
  disconnectGoogleAccount: () => Promise<void>;
  syncNow: (options?: { manual?: boolean }) => Promise<void>;
  syncInBackground: (options?: {
    reason?: 'startup' | 'unlock' | 'foreground' | 'online' | 'mutation';
    forceRefresh?: boolean;
  }) => Promise<void>;
  setSyncDialogOpen: (open: boolean) => void;

  setupPin: (pin: string) => Promise<void>;
  changePin: (
    currentPin: string,
    newPin: string,
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  disablePin: (currentPin: string) => Promise<{ ok: boolean; errorMessage?: string }>;
  setAutoLockTimeout: (timeout: AutoLockTimeoutOption) => Promise<void>;
  submitPin: (pin: string) => Promise<{ ok: boolean; errorMessage?: string }>;
  lockApp: () => void;
  recordBackgroundTime: () => Promise<void>;
  checkAutoLockOnForeground: () => Promise<void>;
  recoverPinWithGoogle: () => Promise<{ ok: boolean; errorMessage?: string }>;

  loadNotes: () => Promise<void>;
  saveCatatanLocal: (input: SaveCatatanInput) => Promise<CatatanRecord>;
  updateCatatanLampiranLocal: (id: string, lampiranIds: string[]) => Promise<CatatanRecord | null>;
  trashCatatan: (id: string) => Promise<void>;
  restoreCatatan: (id: string) => Promise<void>;
  purgeCatatan: (id: string) => Promise<void>;
  archiveCatatanMany: (ids: string[]) => Promise<void>;
  unarchiveCatatan: (id: string) => Promise<void>;
  trashCatatanMany: (ids: string[]) => Promise<void>;
  moveCatatanKoleksiMany: (ids: string[], koleksiId: string | null) => Promise<void>;
  exportLocalBackup: () => Promise<{ ok: boolean; totalCount: number; message: string }>;
  importLocalBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  notifyMediaChanged: () => Promise<void>;
  downloadMediaBlobFromDrive: (mediaId: string, driveFileId: string) => Promise<Blob | null>;

  setActiveTab: (tab: TabUtama) => void;
  openNewCatatan: (defaultDate?: string, defaultTitle?: string, defaultKoleksiId?: string | null) => void;
  openExistingCatatan: (id: string) => void;
  openSearch: () => void;
  openArsip: () => void;
  openSampah: () => void;
  openBaku: () => void;
  closeSubScreen: () => void;
  loadBakuState: () => Promise<void>;
  mulaiTelurBaku: () => Promise<{ ok: boolean; message: string }>;
  beriMakanBaku: () => Promise<{ ok: boolean; message: string; fedAmount?: number }>;

  setFilterKategori: (kategori: FilterKategori) => void;
  setFilterKoleksiId: (id: string | null) => void;
  loadKoleksi: () => Promise<void>;
  /** Buat (tanpa `id`) atau ubah koleksi. Melempar Error berpesan bila tidak valid. */
  simpanKoleksi: (input: { id?: string; nama: string; warna: WarnaCatatan }) => Promise<KoleksiItem>;
  hapusKoleksi: (id: string) => Promise<void>;
  setModeTampilan: (mode: ModeTampilanBeranda) => void;
  setSelectedCalendarDate: (isoDate: string) => void;
  setShowCalendarCard: (visible: boolean) => Promise<void>;
  setShowMotivationCard: (visible: boolean) => Promise<void>;
  setBerandaKartuMode: (mode: BerandaKartuMode) => Promise<void>;
  setThemeMode: (mode: ThemePreference) => Promise<void>;
  setPalette: (id: PalettePreference) => void;
  setCustomPalette: (input: CustomPaletteInput) => void;
  setHomeBackgroundImage: (source: File | string) => Promise<void>;
  setHomeBackgroundSettings: (patch: Partial<HomeBackgroundSettings>) => Promise<void>;
  resetHomeBackground: () => Promise<void>;
  setUiScale: (scale: UiScalePreference) => Promise<void>;
  setOnlineStatus: (online: boolean) => void;
  showSnackbar: (message: string, actionLabel?: string, onAction?: () => void) => void;
  dismissSnackbar: () => void;
}

const BACKUP_BG_STORAGE_KEY = 'diary_last_bg_at';
const SILENT_REFRESH_COOLDOWN_MS = 5 * 60_000;
const FOREGROUND_SYNC_THROTTLE_MS = 30_000;
let autoSyncTimer: number | null = null;
let retrySyncTimer: number | null = null;
let proactiveRefreshTimer: number | null = null;
let syncInFlightPromise: Promise<void> | null = null;
let queuedSyncAfterFlight = false;
let queuedManualSync = false;
let lastSilentRefreshFailedAt = 0;
let lastBackgroundSyncAttemptAt = 0;

function clearAutoSyncTimer(): void {
  if (autoSyncTimer !== null) {
    window.clearTimeout(autoSyncTimer);
    autoSyncTimer = null;
  }
}

function clearRetrySyncTimer(): void {
  if (retrySyncTimer !== null) {
    window.clearTimeout(retrySyncTimer);
    retrySyncTimer = null;
  }
}

function clearProactiveRefreshTimer(): void {
  if (proactiveRefreshTimer !== null) {
    window.clearTimeout(proactiveRefreshTimer);
    proactiveRefreshTimer = null;
  }
}

function readBackgroundFallback(): number | null {
  try {
    const raw = window.localStorage.getItem(BACKUP_BG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeBackgroundFallback(ts: number | null): void {
  try {
    if (ts === null) {
      window.localStorage.removeItem(BACKUP_BG_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BACKUP_BG_STORAGE_KEY, String(ts));
    }
  } catch {
    // Abaikan jika storage terbatas
  }
}

async function loadNoteBuckets() {
  const [active, archived, deleted, outboxCount] = await Promise.all([
    listActiveCatatan(),
    listArchivedCatatan(),
    listDeletedCatatan(),
    db.outbox.count(),
  ]);
  return {
    catatanList: active,
    arsipList: archived,
    sampahList: deleted,
    outboxCount,
  };
}

function resolvePendingSyncStatus(googleConnected: boolean, isOnline: boolean): SyncHealthStatus {
  if (!googleConnected) return 'lokal';
  if (!isOnline) return 'menunggu';
  return getActiveAccessToken() ? 'menunggu' : 'perlu-login';
}

export const useAppStore = create<AppState>((set, get) => ({
  authStage: 'loading',
  pinHash: null,
  pinEnabled: false,
  autoLockTimeout: '5m',
  failedAttempts: 0,
  cooldownUntil: 0,
  lastBackgroundAt: null,

  googleConnected: false,
  googleEmail: '',
  googleName: '',
  googlePhotoUrl: '',
  spreadsheetId: null,

  syncStatus: 'lokal',
  syncMessage: 'Akun Google belum terhubung.',
  outboxCount: 0,
  lastSyncAt: null,
  syncDialogOpen: false,

  activeTab: 'beranda',
  activeScreen: { name: 'main' },
  filterKategori: 'Semua',
  koleksiList: DEFAULT_KOLEKSI.map((item) => ({ ...item })),
  filterKoleksiId: null,
  modeTampilan: 'grid',
  selectedCalendarDate: getTodayIsoDate(),
  showCalendarCard: true,
  showMotivationCard: true,
  berandaKartuMode: 'motivasi',
  themeMode: 'light',
  palette: readCachedPalette(),
  customPalette: readCachedCustomPalette(),
  homeBackground: { ...DEFAULT_HOME_BACKGROUND },
  uiScale: readCachedUiScale(),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  snackbar: null,

  catatanList: [],
  arsipList: [],
  sampahList: [],
  bakuPoinList: [],
  bakuMulaiPada: null,
  isBakuBusy: false,
  isLoadingNotes: false,
  mediaVersion: 0,
  mediaUploadProgress: {},

  initializeApp: async () => {
    try {
      const [
        storedPinHash,
        storedPinEnabled,
        storedAutoLock,
        storedAttempts,
        storedCooldown,
        googleConn,
        googleEmail,
        googleName,
        googlePhoto,
        onboardingSkipped,
        spreadsheetId,
        lastSyncAt,
        storedTheme,
        storedUiScale,
        storedCalendarVisible,
        storedMotivationVisible,
        storedBerandaKartuMode,
        storedHomeBgImage,
        storedHomeBgSettings,
        storedBakuMulaiPada,
        initialPoinList,
        outboxCount,
      ] = await Promise.all([
        getMetaValue(META_KEYS.PIN_HASH),
        getMetaValue(META_KEYS.PIN_ENABLED),
        getMetaValue(META_KEYS.AUTO_LOCK_TIMEOUT),
        getMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS),
        getMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
        getMetaValue(META_KEYS.GOOGLE_CONNECTED),
        getMetaValue(META_KEYS.GOOGLE_EMAIL),
        getMetaValue(META_KEYS.GOOGLE_NAME),
        getMetaValue(META_KEYS.GOOGLE_PHOTO_URL),
        getMetaValue(META_KEYS.ONBOARDING_SKIPPED),
        getMetaValue(META_KEYS.SHEETS_SPREADSHEET_ID),
        getMetaValue(META_KEYS.LAST_SYNC_AT),
        getMetaValue(META_KEYS.THEME_MODE),
        getMetaValue(META_KEYS.UI_SCALE),
        getMetaValue(META_KEYS.CALENDAR_CARD_VISIBLE),
        getMetaValue(META_KEYS.MOTIVATION_CARD_VISIBLE),
        getMetaValue(META_KEYS.BERANDA_KARTU_MODE),
        getMetaValue(META_KEYS.HOME_BG_IMAGE),
        getMetaValue(META_KEYS.HOME_BG_SETTINGS),
        getMetaValue(META_KEYS.BAKU_MULAI_PADA),
        listSemuaPoin(),
        db.outbox.count(),
      ]);

      const resolvedThemeMode: ThemePreference =
        storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system'
          ? storedTheme
          : 'light';
      const resolvedUiScale: UiScalePreference = storedUiScale
        ? parseUiScale(storedUiScale)
        : readCachedUiScale();
      writeCachedUiScale(resolvedUiScale);
      applyUiScaleToDocument(resolvedUiScale);
      const resolvedPalette = readCachedPalette();
      const resolvedCustomPalette = readCachedCustomPalette();
      applyPaletteToDocument(resolvedPalette);
      const resolvedHomeBg: HomeBackgroundState = {
        imageDataUrl: isValidBackgroundDataUrl(storedHomeBgImage) ? storedHomeBgImage : null,
        ...parseHomeBackgroundSettings(storedHomeBgSettings),
      };
      const resolvedShowCalendarCard = storedCalendarVisible !== 'false';
      const resolvedShowMotivationCard = storedMotivationVisible !== 'false';
      const resolvedBerandaKartuMode: BerandaKartuMode =
        storedBerandaKartuMode === 'ayat' ? 'ayat' : 'motivasi';

      const resolvedPinEnabled =
        storedPinEnabled === 'true'
          ? true
          : storedPinEnabled === 'false'
            ? false
            : Boolean(storedPinHash);
      const resolvedAutoLock = parseAutoLockTimeout(storedAutoLock);

      const failedAttempts = storedAttempts ? Number.parseInt(storedAttempts, 10) || 0 : 0;
      const cooldownUntil = storedCooldown ? Number.parseInt(storedCooldown, 10) || 0 : 0;

      const activeCooldownUntil = cooldownUntil > Date.now() ? cooldownUntil : 0;
      if (cooldownUntil > 0 && activeCooldownUntil === 0) {
        await deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL);
      }

      const isGoogleConnected = googleConn === 'true';
      const initialSyncStatus: SyncHealthStatus = !isGoogleConnected
        ? 'lokal'
        : outboxCount > 0
          ? 'menunggu'
          : getActiveAccessToken()
            ? 'tersinkron'
            : 'perlu-login';

      const nextAuthStage: AuthStage = resolvedPinEnabled
        ? storedPinHash
          ? 'locked'
          : 'setup-pin'
        : isGoogleConnected || onboardingSkipped === 'true'
          ? 'unlocked'
          : 'onboarding';

      set({
        pinHash: storedPinHash,
        pinEnabled: resolvedPinEnabled,
        autoLockTimeout: resolvedAutoLock,
        failedAttempts,
        cooldownUntil: activeCooldownUntil,
        googleConnected: isGoogleConnected,
        googleEmail: googleEmail ?? '',
        googleName: googleName ?? '',
        googlePhotoUrl: googlePhoto ?? '',
        spreadsheetId,
        lastSyncAt,
        themeMode: resolvedThemeMode,
        palette: resolvedPalette,
        customPalette: resolvedCustomPalette,
        homeBackground: resolvedHomeBg,
        uiScale: resolvedUiScale,
        showCalendarCard: resolvedShowCalendarCard,
        showMotivationCard: resolvedShowMotivationCard,
        berandaKartuMode: resolvedBerandaKartuMode,
        bakuPoinList: initialPoinList,
        bakuMulaiPada: storedBakuMulaiPada?.trim() || null,
        outboxCount,
        syncStatus: initialSyncStatus,
        syncMessage: isGoogleConnected
          ? outboxCount > 0
            ? `${outboxCount} perubahan menunggu sinkronisasi.`
            : 'Terhubung ke Google.'
          : 'Akun Google belum terhubung.',
        authStage: nextAuthStage,
      });

      if (nextAuthStage === 'unlocked') {
        await get().loadNotes();
        if (isGoogleConnected) {
          void get().syncInBackground({ reason: 'startup' });
        }
      }
    } catch {
      set({
        authStage: 'onboarding',
      });
    }
  },

  skipOnboardingLocal: async () => {
    await Promise.all([
      setMetaValue(META_KEYS.ONBOARDING_SKIPPED, 'true'),
      setMetaValue(META_KEYS.PIN_ENABLED, 'false'),
    ]);
    set({
      pinEnabled: false,
      authStage: 'unlocked',
      snackbar: {
        message: 'Selamat datang di Mindnotes! Kunci PIN dapat diaktifkan kapan saja di Profil.',
      },
    });
    await get().loadNotes();
  },

  connectGoogleAccount: async (options) => {
    const prevEmail = get().googleEmail;
    const accessToken = await requestGoogleAccessToken({
      prompt: 'select_account',
      loginHint: prevEmail || undefined,
    });

    set({ syncStatus: 'menyinkron', syncMessage: 'Menyiapkan folder Drive & spreadsheet…' });
    const conn = await initializeGoogleConnection(accessToken);

    set({
      googleConnected: true,
      googleEmail: conn.email,
      googleName: conn.name,
      googlePhotoUrl: conn.photoUrl,
      spreadsheetId: conn.workspace.spreadsheetId,
    });

    const localPinHash = get().pinHash;

    if (conn.remotePinHash) {
      await Promise.all([
        setMetaValue(META_KEYS.PIN_HASH, conn.remotePinHash),
        setMetaValue(META_KEYS.PIN_ENABLED, 'true'),
      ]);
      set({ pinHash: conn.remotePinHash, pinEnabled: true });

      await get().syncNow({ manual: true });

      if (options?.fromOnboarding || get().authStage !== 'unlocked') {
        set({
          authStage: 'locked',
          snackbar: {
            message: 'Akun Google terhubung. Masukkan PIN 6 angka untuk membuka Mindnotes.',
          },
        });
      } else {
        set({
          snackbar: {
            message: 'Akun Google terhubung. PIN dan catatan telah diselaraskan.',
          },
        });
      }
      return;
    }

    // Belum ada pin_hash di Google Sheets
    if (localPinHash && get().pinEnabled) {
      await pushPinHashToRemoteSettings(accessToken, localPinHash);
      await get().syncNow({ manual: true });
      set({
        authStage: 'unlocked',
        snackbar: {
          message: 'Akun Google terhubung dan catatan lokal mulai disinkronkan.',
        },
      });
      return;
    }

    // Kunci PIN bersifat opsional: langsung buka aplikasi setelah login Google
    await setMetaValue(META_KEYS.PIN_ENABLED, 'false');
    set({
      pinEnabled: false,
      authStage: 'unlocked',
      snackbar: {
        message: 'Akun Google terhubung. Aktifkan Kunci PIN di Profil bila diperlukan.',
      },
    });
    await get().syncNow({ manual: true });
  },

  refreshGoogleSessionAndSync: async () => {
    const email = get().googleEmail;
    lastSilentRefreshFailedAt = 0;
    try {
      await requestGoogleAccessToken({
        prompt: '',
        loginHint: email || undefined,
      });
    } catch (err) {
      if (
        err instanceof Error &&
        'code' in err &&
        (err.code === 'interaction_required' ||
          err.code === 'consent_required' ||
          err.code === 'login_required')
      ) {
        await requestGoogleAccessToken({
          prompt: 'select_account',
          loginHint: email || undefined,
        });
      } else {
        throw err;
      }
    }
    await get().syncNow({ manual: true });
  },

  disconnectGoogleAccount: async () => {
    clearAutoSyncTimer();
    clearRetrySyncTimer();
    clearProactiveRefreshTimer();
    lastSilentRefreshFailedAt = 0;
    revokeAndClearAccessToken();
    await Promise.all([
      clearCalendarData(),
      deleteMetaValue(META_KEYS.GOOGLE_CONNECTED),
      deleteMetaValue(META_KEYS.GOOGLE_EMAIL),
      deleteMetaValue(META_KEYS.GOOGLE_NAME),
      deleteMetaValue(META_KEYS.GOOGLE_PHOTO_URL),
      deleteMetaValue(META_KEYS.DRIVE_ROOT_FOLDER_ID),
      deleteMetaValue(META_KEYS.DRIVE_FOTO_FOLDER_ID),
      deleteMetaValue(META_KEYS.DRIVE_AUDIO_FOLDER_ID),
      deleteMetaValue(META_KEYS.DRIVE_PROFIL_FOLDER_ID),
      deleteMetaValue(META_KEYS.SHEETS_SPREADSHEET_ID),
      deleteMetaValue(META_KEYS.SYNCED_NOTE_VERSIONS),
      deleteMetaValue(META_KEYS.LAST_SYNC_AT),
    ]);

    set({
      googleConnected: false,
      googleEmail: '',
      googleName: '',
      googlePhotoUrl: '',
      spreadsheetId: null,
      lastSyncAt: null,
      syncStatus: 'lokal',
      syncMessage: 'Akun Google dilepas. Catatan lokal tetap aman.',
      snackbar: { message: 'Akun Google berhasil dilepas. Data lokal tetap tersimpan.' },
    });
  },

  syncNow: async (options) => {
    clearAutoSyncTimer();
    clearRetrySyncTimer();
    if (!get().googleConnected) {
      const count = await db.outbox.count();
      set({ syncStatus: 'lokal', outboxCount: count });
      return;
    }

    if (syncInFlightPromise) {
      queuedSyncAfterFlight = true;
      if (options?.manual) queuedManualSync = true;
      await syncInFlightPromise;
      return;
    }

    const executeSync = async () => {
      set({ syncStatus: 'menyinkron', syncMessage: 'Menyinkronkan dengan Google…' });
      const result = await runFullSync({
        ...options,
        onMediaUploadProgress: (mediaId, percent) => {
          set((state) => ({
            mediaUploadProgress: {
              ...state.mediaUploadProgress,
              [mediaId]: percent,
            },
          }));
        },
      });
      await get().loadNotes();

      const lastSyncAt = await getMetaValue(META_KEYS.LAST_SYNC_AT);
      const spreadsheetId =
        result.spreadsheetId ?? (await getMetaValue(META_KEYS.SHEETS_SPREADSHEET_ID));

      try {
        const calendarToken = getUsableCalendarToken();
        if (calendarToken && get().isOnline && (await hasCalendarBeenEnabled())) {
          await fetchTodayTomorrowSchedule(calendarToken, get().googleEmail);
        }
      } catch {
        // Pembaruan cache kalender berjalan senyap di latar belakang.
      }

      set((state) => ({
        syncStatus: result.status,
        syncMessage: result.message,
        outboxCount: result.pendingOutboxCount,
        lastSyncAt,
        spreadsheetId,
        pinHash: result.syncedPinHash ?? state.pinHash,
        pinEnabled: result.syncedPinHash ? true : state.pinEnabled,
        mediaUploadProgress: {},
        mediaVersion: state.mediaVersion + 1,
      }));

      if (
        (result.status === 'gagal' || result.status === 'menunggu') &&
        result.pendingOutboxCount > 0 &&
        get().isOnline &&
        getActiveAccessToken()
      ) {
        const items = await db.outbox.toArray();
        if (items.length > 0) {
          const earliest = Math.min(...items.map((item) => item.berikutnyaPada));
          const delayMs = Math.max(2_000, earliest - Date.now());
          retrySyncTimer = window.setTimeout(() => {
            retrySyncTimer = null;
            if (get().isOnline && getActiveAccessToken()) {
              void get().syncNow();
            }
          }, delayMs);
        }
      }

      if (result.conflictCount > 0) {
        set({
          snackbar: {
            message: `Sinkron selesai. ${result.conflictCount} salinan konflik diamankan agar tidak ada teks hilang.`,
          },
        });
      }

      if (get().googleConnected && getActiveAccessToken()) {
        const expiresAt = getActiveAccessTokenExpiresAt();
        if (expiresAt > Date.now()) {
          clearProactiveRefreshTimer();
          const refreshDelay = Math.max(30_000, expiresAt - Date.now() - 2 * 60_000);
          proactiveRefreshTimer = window.setTimeout(() => {
            proactiveRefreshTimer = null;
            const latest = get();
            if (!latest.googleConnected || !latest.isOnline || latest.authStage !== 'unlocked') return;
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
            void trySilentGoogleTokenRefresh(latest.googleEmail || undefined).then((refreshed) => {
              if (refreshed) {
                lastSilentRefreshFailedAt = 0;
              }
            });
          }, refreshDelay);
        }
      }
    };

    syncInFlightPromise = executeSync().finally(() => {
      syncInFlightPromise = null;
    });
    await syncInFlightPromise;

    if (queuedSyncAfterFlight) {
      const followUpManual = queuedManualSync;
      queuedSyncAfterFlight = false;
      queuedManualSync = false;
      if (get().googleConnected && get().isOnline && getActiveAccessToken()) {
        await get().syncNow(followUpManual ? { manual: true } : undefined);
      }
    }
  },

  syncInBackground: async (options) => {
    const state = get();
    if (!state.googleConnected || !state.isOnline || state.authStage !== 'unlocked') {
      return;
    }

    let token = getActiveAccessToken();
    if (!token) {
      const canAttemptRefresh =
        Boolean(options?.forceRefresh) ||
        Date.now() - lastSilentRefreshFailedAt >= SILENT_REFRESH_COOLDOWN_MS;
      if (!canAttemptRefresh) {
        return;
      }

      set({
        syncStatus: 'menyinkron',
        syncMessage: 'Menyambungkan sinkronisasi latar belakang…',
      });

      token = await trySilentGoogleTokenRefresh(state.googleEmail || undefined);
      if (!token) {
        lastSilentRefreshFailedAt = Date.now();
        const latestOutbox = get().outboxCount;
        set({
          syncStatus: 'perlu-login',
          syncMessage:
            latestOutbox > 0
              ? `Sesi Google habis. ${latestOutbox} perubahan aman di antrean lokal.`
              : 'Sesi Google berakhir. Ketuk indikator untuk perbarui.',
        });
        return;
      }
      lastSilentRefreshFailedAt = 0;
    }

    if (
      options?.reason === 'foreground' &&
      get().outboxCount === 0 &&
      Date.now() - lastBackgroundSyncAttemptAt < FOREGROUND_SYNC_THROTTLE_MS
    ) {
      return;
    }

    lastBackgroundSyncAttemptAt = Date.now();
    await get().syncNow();
  },

  setSyncDialogOpen: (open) => set({ syncDialogOpen: open }),

  setupPin: async (pin: string) => {
    const hashed = await hashPin(pin);
    await Promise.all([
      setMetaValue(META_KEYS.PIN_HASH, hashed),
      setMetaValue(META_KEYS.PIN_ENABLED, 'true'),
      setMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS, '0'),
      deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
      deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT),
    ]);
    writeBackgroundFallback(null);

    set({
      pinHash: hashed,
      pinEnabled: true,
      failedAttempts: 0,
      cooldownUntil: 0,
      lastBackgroundAt: null,
      authStage: 'unlocked',
      snackbar: { message: 'Kunci PIN 6 angka aktif dan tersimpan.' },
    });

    const token = getActiveAccessToken();
    if (get().googleConnected) {
      if (token && get().isOnline) {
        try {
          await pushPinHashToRemoteSettings(token, hashed);
          await get().syncNow({ manual: true });
        } catch {
          await enqueueSettingSync('pin_hash', hashed);
        }
      } else {
        await enqueueSettingSync('pin_hash', hashed);
      }
    }
    await get().loadNotes();
  },

  changePin: async (currentPin: string, newPin: string) => {
    const { pinHash, googleConnected, isOnline } = get();
    if (!/^\d{6}$/.test(newPin)) {
      return { ok: false, errorMessage: 'PIN baru harus terdiri dari tepat 6 angka.' };
    }
    if (!pinHash) {
      return { ok: false, errorMessage: 'PIN belum diatur di perangkat ini.' };
    }

    const isMatch = await verifyPin(currentPin, pinHash);
    if (!isMatch) {
      return { ok: false, errorMessage: 'PIN saat ini tidak sesuai.' };
    }

    const hashed = await hashPin(newPin);
    await Promise.all([
      setMetaValue(META_KEYS.PIN_HASH, hashed),
      setMetaValue(META_KEYS.PIN_ENABLED, 'true'),
    ]);
    set({
      pinHash: hashed,
      pinEnabled: true,
      snackbar: { message: 'PIN 6 angka berhasil diperbarui.' },
    });

    const token = getActiveAccessToken();
    if (googleConnected) {
      if (token && isOnline) {
        try {
          await pushPinHashToRemoteSettings(token, hashed);
        } catch {
          await enqueueSettingSync('pin_hash', hashed);
          set({
            snackbar: {
              message:
                'PIN lokal diperbarui. Perubahan PIN masuk antrean sinkronisasi Google.',
            },
          });
        }
      } else {
        await enqueueSettingSync('pin_hash', hashed);
      }
    }

    return { ok: true };
  },

  disablePin: async (currentPin: string) => {
    const { pinHash, googleConnected, isOnline } = get();
    if (pinHash) {
      const isMatch = await verifyPin(currentPin, pinHash);
      if (!isMatch) {
        return { ok: false, errorMessage: 'PIN saat ini tidak sesuai.' };
      }
    }

    await Promise.all([
      deleteMetaValue(META_KEYS.PIN_HASH),
      setMetaValue(META_KEYS.PIN_ENABLED, 'false'),
      setMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS, '0'),
      deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
      deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT),
    ]);
    writeBackgroundFallback(null);

    set({
      pinHash: null,
      pinEnabled: false,
      failedAttempts: 0,
      cooldownUntil: 0,
      lastBackgroundAt: null,
      snackbar: { message: 'Kunci PIN dinonaktifkan.' },
    });

    const token = getActiveAccessToken();
    if (googleConnected) {
      if (token && isOnline) {
        try {
          await pushPinHashToRemoteSettings(token, '');
          await get().syncNow({ manual: true });
        } catch {
          await enqueueSettingSync('pin_hash', '');
        }
      } else {
        await enqueueSettingSync('pin_hash', '');
      }
    }

    return { ok: true };
  },

  setAutoLockTimeout: async (timeout) => {
    await setMetaValue(META_KEYS.AUTO_LOCK_TIMEOUT, timeout);
    const label = getAutoLockOption(timeout).label;
    set({
      autoLockTimeout: timeout,
      snackbar: { message: `Penguncian otomatis diatur ke: ${label}.` },
    });
  },

  submitPin: async (pin: string) => {
    const { pinHash, failedAttempts, cooldownUntil } = get();
    if (!pinHash) {
      set({ authStage: 'setup-pin' });
      return { ok: false, errorMessage: 'PIN belum diatur.' };
    }

    const now = Date.now();
    const remainingSec = getCooldownRemainingSeconds(cooldownUntil, now);
    if (remainingSec > 0) {
      return {
        ok: false,
        errorMessage: `Terlalu banyak percobaan salah. Coba lagi dalam ${remainingSec} detik.`,
      };
    }

    const isMatch = await verifyPin(pin, pinHash);
    if (isMatch) {
      await Promise.all([
        setMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS, '0'),
        deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
        deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT),
      ]);
      writeBackgroundFallback(null);

      set({
        failedAttempts: 0,
        cooldownUntil: 0,
        lastBackgroundAt: null,
        authStage: 'unlocked',
      });
      await get().loadNotes();
      if (get().googleConnected) {
        void get().syncInBackground({ reason: 'unlock' });
      }
      return { ok: true };
    }

    const next = registerFailedPinAttempt({ failedAttempts, cooldownUntil }, now);
    await Promise.all([
      setMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS, String(next.failedAttempts)),
      next.cooldownUntil > 0
        ? setMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL, String(next.cooldownUntil))
        : deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
    ]);

    set({
      failedAttempts: next.failedAttempts,
      cooldownUntil: next.cooldownUntil,
    });

    if (next.triggeredCooldown) {
      const waitSec = getCooldownRemainingSeconds(next.cooldownUntil, now);
      return {
        ok: false,
        errorMessage: `Salah 5 kali berturut-turut. Tunggu ${waitSec} detik sebelum mencoba lagi.`,
      };
    }

    const sisa = 5 - next.failedAttempts;
    return {
      ok: false,
      errorMessage: `PIN salah. Tersisa ${sisa} percobaan sebelum jeda otomatis.`,
    };
  },

  lockApp: () => {
    const { pinEnabled, pinHash } = get();
    if (!pinEnabled || !pinHash) return;
    writeBackgroundFallback(null);
    set({
      authStage: 'locked',
      lastBackgroundAt: null,
    });
  },

  recordBackgroundTime: async () => {
    const { authStage, pinEnabled, pinHash, autoLockTimeout } = get();
    if (!pinEnabled || !pinHash || authStage !== 'unlocked') return;
    if (autoLockTimeout === 'tidak-pernah') return;
    const now = Date.now();
    writeBackgroundFallback(now);
    set({ lastBackgroundAt: now });
    try {
      await setMetaValue(META_KEYS.LAST_BACKGROUND_AT, String(now));
    } catch {
      // Fallback localStorage sudah tersimpan sinkron
    }
  },

  checkAutoLockOnForeground: async () => {
    const { authStage, pinEnabled, pinHash, lastBackgroundAt, autoLockTimeout } = get();
    if (authStage !== 'unlocked') return;

    const triggerPendingSyncIfNeeded = () => {
      const latest = get();
      if (latest.googleConnected && latest.isOnline) {
        void latest.syncInBackground({ reason: 'foreground' });
      }
    };

    if (!pinEnabled || !pinHash) {
      triggerPendingSyncIfNeeded();
      return;
    }

    let bgAt = lastBackgroundAt ?? readBackgroundFallback();
    if (bgAt === null) {
      const stored = await getMetaValue(META_KEYS.LAST_BACKGROUND_AT);
      if (stored) {
        const parsed = Number.parseInt(stored, 10);
        bgAt = Number.isFinite(parsed) ? parsed : null;
      }
    }

    if (shouldAutoLock(bgAt, Date.now(), autoLockTimeout)) {
      writeBackgroundFallback(null);
      await deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT);
      set({
        authStage: 'locked',
        lastBackgroundAt: null,
        snackbar: {
          message:
            autoLockTimeout === 'segera'
              ? 'Aplikasi dikunci otomatis.'
              : 'Aplikasi dikunci otomatis setelah tidak aktif.',
        },
      });
      return;
    }

    writeBackgroundFallback(null);
    set({ lastBackgroundAt: null });
    await deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT);
    triggerPendingSyncIfNeeded();
  },

  recoverPinWithGoogle: async () => {
    const { googleConnected, googleEmail, isOnline } = get();
    if (!googleConnected) {
      return {
        ok: false,
        errorMessage:
          'Akun Google belum tertaut di perangkat ini. Pemulihan PIN lewat Google hanya tersedia bila sinkronisasi Google sudah aktif sebelumnya.',
      };
    }
    if (!isOnline) {
      return {
        ok: false,
        errorMessage: 'Koneksi internet diperlukan untuk memverifikasi akun Google.',
      };
    }

    try {
      const accessToken = await requestGoogleAccessToken({
        prompt: 'select_account',
        loginHint: googleEmail || undefined,
      });
      const profile = await fetchGoogleUserProfile(accessToken);
      if (
        googleEmail &&
        profile.email &&
        profile.email.toLocaleLowerCase() !== googleEmail.toLocaleLowerCase()
      ) {
        return {
          ok: false,
          errorMessage: `Akun Google (${profile.email}) tidak sesuai dengan akun yang tertaut (${googleEmail}).`,
        };
      }

      await Promise.all([
        deleteMetaValue(META_KEYS.PIN_HASH),
        setMetaValue(META_KEYS.PIN_ENABLED, 'true'),
        setMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS, '0'),
        deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
        deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT),
      ]);
      writeBackgroundFallback(null);

      set({
        pinHash: null,
        pinEnabled: true,
        failedAttempts: 0,
        cooldownUntil: 0,
        lastBackgroundAt: null,
        authStage: 'setup-pin',
        snackbar: {
          message: 'Akun Google terverifikasi. Silakan buat PIN 6 angka baru.',
        },
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        errorMessage:
          err instanceof Error ? err.message : 'Verifikasi Google gagal. Silakan coba lagi.',
      };
    }
  },

  loadNotes: async () => {
    set({ isLoadingNotes: true });
    void get().loadKoleksi();
    void get().loadBakuState();
    try {
      const buckets = await loadNoteBuckets();
      set({
        ...buckets,
        isLoadingNotes: false,
      });
    } catch {
      set({ isLoadingNotes: false });
    }
  },

  saveCatatanLocal: async (input) => {
    const saved = await saveCatatan(input);
    await beriPoinCatatanJikaLayak(saved);
    const [buckets, bakuPoinList] = await Promise.all([
      loadNoteBuckets(),
      listSemuaPoin(),
    ]);

    const { googleConnected, isOnline } = get();
    set({
      ...buckets,
      bakuPoinList,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
    });

    if (googleConnected && isOnline) {
      clearAutoSyncTimer();
      clearRetrySyncTimer();
      autoSyncTimer = window.setTimeout(() => {
        autoSyncTimer = null;
        void get().syncInBackground({ reason: 'mutation' });
      }, 900);
    }

    return saved;
  },

  updateCatatanLampiranLocal: async (id, lampiranIds) => {
    const updated = await updateCatatanLampiranOnly(id, lampiranIds);
    if (!updated) return null;

    const buckets = await loadNoteBuckets();

    const { googleConnected, isOnline } = get();
    set({
      ...buckets,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
    });

    if (googleConnected && isOnline) {
      clearAutoSyncTimer();
      clearRetrySyncTimer();
      autoSyncTimer = window.setTimeout(() => {
        autoSyncTimer = null;
        void get().syncInBackground({ reason: 'mutation' });
      }, 900);
    }

    return updated;
  },

  trashCatatan: async (id) => {
    await moveCatatanToTrash(id);
    const buckets = await loadNoteBuckets();
    const { googleConnected, isOnline } = get();

    set({
      ...buckets,
      activeScreen: { name: 'main' },
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
      snackbar: {
        message: 'Catatan dipindahkan ke Sampah.',
        actionLabel: 'Urungkan',
        onAction: () => {
          void get().restoreCatatan(id);
        },
      },
    });

    if (googleConnected && isOnline) {
      void get().syncInBackground({ reason: 'mutation' });
    }
  },

  restoreCatatan: async (id) => {
    await restoreCatatanFromTrash(id);
    const buckets = await loadNoteBuckets();
    const { googleConnected, isOnline } = get();

    set({
      ...buckets,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
      snackbar: { message: 'Catatan berhasil dipulihkan.' },
    });

    if (googleConnected && isOnline) {
      void get().syncInBackground({ reason: 'mutation' });
    }
  },

  purgeCatatan: async (id) => {
    // 1. Tandai lampiran catatan sebagai terhapus (soft delete lokal + antrean outbox).
    const lampiranTerhapus = await softDeleteMediaForCatatan(id);

    // 2. Ubah catatan menjadi status `dibuang`, isi dikosongkan, dan catat ke outbox.
    const purged = await purgeCatatanRecord(id);
    if (!purged) {
      set({ snackbar: { message: 'Catatan tidak ditemukan di Sampah.' } });
      return;
    }

    const buckets = await loadNoteBuckets();
    const { googleConnected, isOnline } = get();

    const jumlahLampiran = lampiranTerhapus.length;
    set({
      ...buckets,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
      snackbar: {
        message:
          jumlahLampiran > 0
            ? `Catatan dibuang permanen. ${jumlahLampiran} lampiran ikut dihapus dari Drive saat sinkronisasi.`
            : 'Catatan dibuang permanen.',
      },
    });

    // 3. Sinkronkan perubahan status sampah ke Google Sheets/Drive.
    if (googleConnected && isOnline) {
      void get().syncInBackground({ reason: 'mutation' });
    }
  },

  archiveCatatanMany: async (ids) => {
    const count = await archiveCatatanBatch(ids);
    if (count === 0) return;
    const buckets = await loadNoteBuckets();
    const { googleConnected, isOnline } = get();

    set({
      ...buckets,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
      snackbar: {
        message: `${count} catatan diarsipkan.`,
        actionLabel: 'Lihat Arsip',
        onAction: () => get().openArsip(),
      },
    });

    if (googleConnected && isOnline) {
      void get().syncInBackground({ reason: 'mutation' });
    }
  },

  unarchiveCatatan: async (id) => {
    const restored = await unarchiveCatatanRecord(id);
    if (!restored) return;
    const buckets = await loadNoteBuckets();
    const { googleConnected, isOnline } = get();

    set({
      ...buckets,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
      snackbar: { message: 'Catatan dikembalikan ke Beranda.' },
    });

    if (googleConnected && isOnline) {
      void get().syncInBackground({ reason: 'mutation' });
    }
  },

  trashCatatanMany: async (ids) => {
    const count = await trashCatatanBatch(ids);
    if (count === 0) return;
    const buckets = await loadNoteBuckets();
    const { googleConnected, isOnline } = get();

    set({
      ...buckets,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
      snackbar: {
        message: `${count} catatan dipindahkan ke Sampah.`,
        actionLabel: 'Lihat Sampah',
        onAction: () => get().openSampah(),
      },
    });

    if (googleConnected && isOnline) {
      void get().syncInBackground({ reason: 'mutation' });
    }
  },

  moveCatatanKoleksiMany: async (ids, koleksiId) => {
    const count = await moveCatatanKoleksiBatch(ids, koleksiId);
    if (count === 0) return;
    const buckets = await loadNoteBuckets();
    const { googleConnected, isOnline, koleksiList } = get();
    const targetName = koleksiId
      ? koleksiList.find((k) => k.id === koleksiId)?.nama ?? 'tag terpilih'
      : 'Tanpa tag';

    set({
      ...buckets,
      syncStatus: resolvePendingSyncStatus(googleConnected, isOnline),
      snackbar: {
        message: `${count} catatan dipindahkan ke "${targetName}".`,
      },
    });

    if (googleConnected && isOnline) {
      void get().syncInBackground({ reason: 'mutation' });
    }
  },

  exportLocalBackup: async () => {
    try {
      const notes = await listAllCatatanForBackup();
      if (notes.length === 0) {
        const message = 'Belum ada catatan lokal untuk diekspor.';
        set({ snackbar: { message } });
        return { ok: false, totalCount: 0, message };
      }

      const [koleksiState, poinList] = await Promise.all([loadKoleksiState(), listSemuaPoin()]);
      const payload = buildBackupPayload(notes, koleksiState, poinList);
      triggerJsonDownload(payload);
      const message = `Berhasil mengekspor ${notes.length} catatan ke berkas cadangan (.json).`;
      set({ snackbar: { message } });
      return { ok: true, totalCount: notes.length, message };
    } catch {
      const message = 'Gagal mengekspor cadangan lokal. Silakan coba lagi.';
      set({ snackbar: { message } });
      return { ok: false, totalCount: 0, message };
    }
  },

  importLocalBackup: async (file: File) => {
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      const message = 'Ukuran berkas terlalu besar (maksimal 20 MB). Impor dibatalkan.';
      set({ snackbar: { message } });
      return { ok: false, message };
    }

    try {
      const rawText = await file.text();
      const validation = parseAndValidateBackupJson(rawText);
      if (!validation.ok) {
        set({ snackbar: { message: validation.errorMessage } });
        return { ok: false, message: validation.errorMessage };
      }

      const result = await mergeImportedCatatanWithOutbox(validation.notes);
      const poinMergeResult = await mergeImportedPoinWithOutbox(validation.poin);
      const mergedKoleksi = unionKoleksi(await loadKoleksiState(), validation.koleksi);
      if (mergedKoleksi) {
        await persistKoleksiState(mergedKoleksi);
        set({ koleksiList: mergedKoleksi.items });
      }
      const [buckets, bakuPoinList] = await Promise.all([
        loadNoteBuckets(),
        listSemuaPoin(),
      ]);

      const { googleConnected, isOnline } = get();
      const changedCount =
        result.addedCount +
        result.updatedCount +
        poinMergeResult.addedCount +
        poinMergeResult.updatedCount;
      const parts: string[] = [];
      if (result.addedCount > 0) parts.push(`${result.addedCount} ditambahkan`);
      if (result.updatedCount > 0) parts.push(`${result.updatedCount} diperbarui`);
      if (result.skippedCount > 0) parts.push(`${result.skippedCount} sudah mutakhir`);

      const summary = parts.length > 0 ? parts.join(', ') : '0 perubahan';
      const syncHint =
        changedCount > 0 && googleConnected
          ? isOnline && getActiveAccessToken()
            ? ' · Mulai menyinkronkan ke Google.'
            : ' · Masuk antrean sinkronisasi.'
          : '';
      const message = `Impor cadangan selesai (${summary})${syncHint}`;

      set({
        ...buckets,
        bakuPoinList,
        syncStatus: !googleConnected
          ? 'lokal'
          : buckets.outboxCount > 0
            ? !isOnline
              ? 'menunggu'
              : getActiveAccessToken()
                ? 'menunggu'
                : 'perlu-login'
            : get().syncStatus,
        snackbar: { message },
      });

      if (changedCount > 0 && googleConnected && isOnline) {
        void get().syncInBackground({ reason: 'mutation' });
      }

      return { ok: true, message };
    } catch {
      const message =
        'Gagal membaca atau mengimpor berkas cadangan. Data lokal Anda tetap aman.';
      set({ snackbar: { message } });
      return { ok: false, message };
    }
  },

  notifyMediaChanged: async () => {
    const outboxCount = await db.outbox.count();
    const { googleConnected, isOnline } = get();

    set((state) => ({
      outboxCount,
      mediaVersion: state.mediaVersion + 1,
      syncStatus: !googleConnected
        ? 'lokal'
        : !isOnline
          ? 'menunggu'
          : getActiveAccessToken()
            ? 'menunggu'
            : 'perlu-login',
    }));

    if (googleConnected && isOnline) {
      clearAutoSyncTimer();
      clearRetrySyncTimer();
      autoSyncTimer = window.setTimeout(() => {
        autoSyncTimer = null;
        void get().syncInBackground({ reason: 'mutation' });
      }, 900);
    }
  },

  downloadMediaBlobFromDrive: async (mediaId, driveFileId) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return null;
    }

    const token = getActiveAccessToken();
    if (!token) {
      if (get().googleConnected) {
        set({ syncStatus: 'perlu-login' });
      }
      return null;
    }

    try {
      const blob = await downloadDriveMediaBlob(token, driveFileId);
      await cacheDownloadedMediaBlob(mediaId, blob);
      set((state) => ({ mediaVersion: state.mediaVersion + 1 }));
      return blob;
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        clearActiveAccessToken();
        set({
          syncStatus: 'perlu-login',
          syncMessage: 'Sesi Google berakhir. Perbarui sesi untuk memuat lampiran dari Drive.',
        });
      }
      return null;
    }
  },

  setActiveTab: (tab) => {
    if (tab !== 'beranda') {
      ensureSubViewHistoryEntry(tab);
    }
    set({ activeTab: tab, activeScreen: { name: 'main' } });
  },

  openNewCatatan: (defaultDate, defaultTitle, defaultKoleksiId) => {
    ensureSubViewHistoryEntry('editor');
    set((state) => ({
      activeScreen: {
        name: 'editor',
        catatanId: null,
        initialMode: 'edit',
        defaultDate: defaultDate ?? getTodayIsoDate(),
        defaultTitle,
        defaultKoleksiId:
          defaultKoleksiId !== undefined
            ? defaultKoleksiId
            : resolveDefaultKoleksiForNewNote(
                state.activeTab,
                state.filterKoleksiId,
                state.koleksiList
              ),
      },
    }));
  },

  openExistingCatatan: (id) => {
    ensureSubViewHistoryEntry('lihat');
    set({
      activeScreen: {
        name: 'editor',
        catatanId: id,
        initialMode: 'lihat',
      },
    });
  },

  openSearch: () => {
    ensureSubViewHistoryEntry('cari');
    set({ activeTab: 'beranda', activeScreen: { name: 'search' } });
  },
  openArsip: () => {
    ensureSubViewHistoryEntry('arsip');
    set({ activeScreen: { name: 'arsip' } });
  },
  openSampah: () => {
    ensureSubViewHistoryEntry('sampah');
    set({ activeScreen: { name: 'sampah' } });
  },
  openBaku: () => {
    ensureSubViewHistoryEntry('baku');
    void get().loadBakuState();
    set({ activeScreen: { name: 'baku' } });
  },
  closeSubScreen: () => set({ activeScreen: { name: 'main' } }),

  loadBakuState: async () => {
    const [bakuPoinList, storedMulai] = await Promise.all([
      listSemuaPoin(),
      getMetaValue(META_KEYS.BAKU_MULAI_PADA),
    ]);
    set({
      bakuPoinList,
      bakuMulaiPada: storedMulai?.trim() || null,
    });
  },

  mulaiTelurBaku: async () => {
    const state = get();
    if (state.isBakuBusy) {
      return { ok: false, message: 'Sedang memproses permintaan Baku.' };
    }
    const cekAwal = bisaMulaiTelur({
      online: state.isOnline,
      google: state.googleConnected,
      tersinkron: state.syncStatus === 'tersinkron' && state.outboxCount === 0,
      mulaiPada: state.bakuMulaiPada,
    });
    if (!cekAwal.boleh) {
      return { ok: false, message: cekAwal.alasan ?? PESAN_BAKU_BUTUH_INTERNET };
    }

    set({ isBakuBusy: true });
    try {
      await get().syncNow();
      await get().loadBakuState();

      const setelahPull = get();
      if (setelahPull.bakuMulaiPada) {
        return { ok: true, message: 'Telur sudah dimulai sebelumnya dan diselaraskan.' };
      }
      if (
        !setelahPull.isOnline ||
        !setelahPull.googleConnected ||
        setelahPull.syncStatus !== 'tersinkron' ||
        setelahPull.outboxCount > 0
      ) {
        return { ok: false, message: PESAN_BAKU_BUTUH_INTERNET };
      }

      const token = getActiveAccessToken();
      const startedAt = token ? await fetchGoogleServerNowIso(token) : new Date().toISOString();

      await setMetaValue(META_KEYS.BAKU_MULAI_PADA, startedAt);
      await enqueueSettingSync('baku_mulai_pada', startedAt);
      const pendingOutboxCount = await db.outbox.count();
      set({ bakuMulaiPada: startedAt, outboxCount: pendingOutboxCount });

      await get().syncNow();
      const akhir = get();
      if (akhir.syncStatus !== 'tersinkron') {
        const outboxSetting = (await db.outbox.where('entitasId').equals('baku_mulai_pada').toArray()).filter(
          (item) => item.entitas === 'settings',
        );
        if (outboxSetting.length > 0) {
          await db.outbox.bulkDelete(outboxSetting.map((x) => x.id));
          await deleteMetaValue(META_KEYS.BAKU_MULAI_PADA);
          const countAfterRollback = await db.outbox.count();
          set({ bakuMulaiPada: null, outboxCount: countAfterRollback });
          return {
            ok: false,
            message: 'Gagal menyinkronkan waktu mulai telur ke Google Sheets. Coba lagi.',
          };
        }
      }

      await get().loadBakuState();
      return { ok: true, message: 'Telur Baku dimulai! Akan menetas dalam 24 jam.' };
    } finally {
      set({ isBakuBusy: false });
    }
  },

  beriMakanBaku: async () => {
    const state = get();
    if (state.isBakuBusy) {
      return { ok: false, message: 'Sedang memproses makan Baku.' };
    }
    const cekAwal = bisaBeriMakan({
      online: state.isOnline,
      google: state.googleConnected,
      tersinkron: state.syncStatus === 'tersinkron' && state.outboxCount === 0,
      persediaan: hitungPersediaanBaku(state.bakuPoinList),
    });
    if (!cekAwal.boleh) {
      return { ok: false, message: cekAwal.alasan ?? PESAN_BAKU_BUTUH_INTERNET };
    }

    set({ isBakuBusy: true });
    try {
      // Langkah 2 PRD 5.7: sinkronkan dulu untuk menarik data terbaru lintas perangkat
      await get().syncNow();
      await get().loadBakuState();

      const setelahPull = get();
      const jumlahPersediaan = hitungPersediaanBaku(setelahPull.bakuPoinList);
      const cekSetelahPull = bisaBeriMakan({
        online: setelahPull.isOnline,
        google: setelahPull.googleConnected,
        tersinkron:
          setelahPull.syncStatus === 'tersinkron' && setelahPull.outboxCount === 0,
        persediaan: jumlahPersediaan,
      });
      if (!cekSetelahPull.boleh) {
        return { ok: false, message: cekSetelahPull.alasan ?? PESAN_BAKU_BUTUH_INTERNET };
      }

      // Langkah 4 PRD 5.7: tulis satu baris makan + outbox dalam satu transaksi Dexie
      const makanRecord = await buatPoinMakanTransaksi(jumlahPersediaan, getTodayIsoDate());
      const [poinTerbaru, outboxTerbaru] = await Promise.all([
        listSemuaPoin(),
        db.outbox.count(),
      ]);
      set({
        bakuPoinList: poinTerbaru,
        outboxCount: outboxTerbaru,
        syncStatus: resolvePendingSyncStatus(setelahPull.googleConnected, setelahPull.isOnline),
      });

      // Langkah 5 PRD 5.7: sinkronkan ke Sheets; batalkan baris lokal jika gagal & belum menyentuh Sheets
      await get().syncNow();
      const akhir = get();
      if (akhir.syncStatus !== 'tersinkron') {
        const dibatalkan = await batalkanPoinMakanBelumTerkirim(makanRecord.id);
        await get().loadBakuState();
        const sisaOutbox = await db.outbox.count();
        set({ outboxCount: sisaOutbox });
        if (dibatalkan) {
          return {
            ok: false,
            message: 'Gagal menyinkronkan makan ke Google Sheets. Cookies dikembalikan ke persediaan.',
          };
        }
        return {
          ok: false,
          message: 'Sinkronisasi makan masih tertunda; akan diselesaikan otomatis saat terhubung.',
        };
      }

      await get().loadBakuState();
      return {
        ok: true,
        fedAmount: jumlahPersediaan,
        message: `Baku menyantap ${jumlahPersediaan} cookies!`,
      };
    } finally {
      set({ isBakuBusy: false });
    }
  },

  setFilterKategori: (kategori) => set({ filterKategori: kategori }),

  setFilterKoleksiId: (id) => set({ filterKoleksiId: id }),

  loadKoleksi: async () => {
    const state = await loadKoleksiState();
    set((prev) => ({
      koleksiList: state.items,
      // Reset filter bila koleksinya sudah tidak ada (mis. dihapus di perangkat lain).
      filterKoleksiId:
        prev.filterKoleksiId && !state.items.some((k) => k.id === prev.filterKoleksiId) ? null : prev.filterKoleksiId,
    }));
  },

  simpanKoleksi: async ({ id, nama, warna }) => {
    const cleanName = nama.trim().replace(/\s+/g, ' ');
    if (!cleanName) throw new Error('Nama koleksi tidak boleh kosong.');
    if (cleanName.length > MAX_NAMA_KOLEKSI) {
      throw new Error(`Nama koleksi maksimal ${MAX_NAMA_KOLEKSI} karakter.`);
    }
    const current = await loadKoleksiState();
    const duplicate = current.items.some(
      (k) => k.id !== id && k.nama.toLocaleLowerCase('id-ID') === cleanName.toLocaleLowerCase('id-ID')
    );
    if (duplicate) throw new Error(`Koleksi "${cleanName}" sudah ada.`);

    const nowIso = new Date().toISOString();
    let saved: KoleksiItem;
    let items: KoleksiItem[];
    if (id) {
      const existing = current.items.find((k) => k.id === id);
      if (!existing) throw new Error('Koleksi tidak ditemukan.');
      saved = { ...existing, nama: cleanName, warna };
      items = current.items.map((k) => (k.id === id ? saved : k));
    } else {
      if (current.items.length >= MAX_KOLEKSI) throw new Error(`Maksimal ${MAX_KOLEKSI} koleksi.`);
      saved = { id: createKoleksiId(), nama: cleanName, warna, dibuatPada: nowIso };
      items = [...current.items, saved];
    }
    await persistKoleksiState({ updatedAt: nowIso, items });
    set({ koleksiList: items });
    if (get().googleConnected) void get().syncInBackground({ reason: 'mutation' });
    return saved;
  },

  hapusKoleksi: async (id) => {
    const current = await loadKoleksiState();
    const items = current.items.filter((k) => k.id !== id);
    // Catatan di dalamnya tidak dihapus; mereka otomatis menjadi "tanpa koleksi".
    await persistKoleksiState({ updatedAt: new Date().toISOString(), items });
    set((prev) => ({ koleksiList: items, filterKoleksiId: prev.filterKoleksiId === id ? null : prev.filterKoleksiId }));
    if (get().googleConnected) void get().syncInBackground({ reason: 'mutation' });
  },
  setModeTampilan: (mode) => set({ modeTampilan: mode }),
  setSelectedCalendarDate: (isoDate) => set({ selectedCalendarDate: isoDate }),
  setShowCalendarCard: async (visible) => {
    await setMetaValue(META_KEYS.CALENDAR_CARD_VISIBLE, visible ? 'true' : 'false');
    set({ showCalendarCard: visible });
  },
  setShowMotivationCard: async (visible) => {
    await setMetaValue(META_KEYS.MOTIVATION_CARD_VISIBLE, visible ? 'true' : 'false');
    set({ showMotivationCard: visible });
  },
  setBerandaKartuMode: async (mode) => {
    await setMetaValue(META_KEYS.BERANDA_KARTU_MODE, mode);
    set({ berandaKartuMode: mode });
  },

  setThemeMode: async (mode) => {
    await setMetaValue(META_KEYS.THEME_MODE, mode);
    set({ themeMode: mode });
  },

  setPalette: (id) => {
    const resolved = parsePalette(id);
    writeCachedPalette(resolved);
    if (resolved === 'custom') {
      const source = get().customPalette ?? readCachedCustomPalette() ?? DEFAULT_CUSTOM_PALETTE;
      applyCustomPalette(source);
    }
    applyPaletteToDocument(resolved);
    set({ palette: resolved });
  },

  setCustomPalette: (input) => {
    applyCustomPalette(input, { persist: true });
    writeCachedPalette('custom');
    applyPaletteToDocument('custom');
    set({
      customPalette: readCachedCustomPalette() ?? input,
      palette: 'custom',
    });
  },

  setHomeBackgroundImage: async (source) => {
    const dataUrl =
      typeof source === 'string' ? source : await processBackgroundImageFile(source);
    if (!isValidBackgroundDataUrl(dataUrl)) {
      throw new Error('Format gambar latar tidak valid.');
    }
    await setMetaValue(META_KEYS.HOME_BG_IMAGE, dataUrl);
    set((prev) => ({
      homeBackground: {
        ...prev.homeBackground,
        imageDataUrl: dataUrl,
      },
    }));
  },

  setHomeBackgroundSettings: async (patch) => {
    const current = get().homeBackground;
    const nextSettings = normalizeHomeBackgroundSettings({
      dimPercent: current.dimPercent,
      blurPx: current.blurPx,
      matte: current.matte,
      grooved: current.grooved,
      ...patch,
    });
    set((prev) => ({
      homeBackground: {
        ...prev.homeBackground,
        ...nextSettings,
      },
    }));
    await setMetaValue(META_KEYS.HOME_BG_SETTINGS, JSON.stringify(nextSettings));
  },

  resetHomeBackground: async () => {
    set({
      homeBackground: {
        imageDataUrl: null,
        ...DEFAULT_HOME_BACKGROUND_SETTINGS,
      },
    });
    await Promise.all([
      deleteMetaValue(META_KEYS.HOME_BG_IMAGE),
      deleteMetaValue(META_KEYS.HOME_BG_SETTINGS),
    ]);
  },

  setUiScale: async (scale) => {
    writeCachedUiScale(scale);
    applyUiScaleToDocument(scale);
    await setMetaValue(META_KEYS.UI_SCALE, scale);
    set({ uiScale: scale });
  },

  setOnlineStatus: (online) => {
    set({ isOnline: online });
    if (online && get().googleConnected && get().authStage === 'unlocked') {
      void get().syncInBackground({ reason: 'online', forceRefresh: true });
    }
  },

  showSnackbar: () => set({ snackbar: null }),
  dismissSnackbar: () => set({ snackbar: null }),
}));
