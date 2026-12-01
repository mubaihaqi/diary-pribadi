import { create } from 'zustand';
import {
  listActiveCatatan,
  listDeletedCatatan,
  moveCatatanToTrash,
  restoreCatatanFromTrash,
  saveCatatan,
  type SaveCatatanInput,
} from '../db/catatanRepo';
import {
  deleteMetaValue,
  getMetaValue,
  META_KEYS,
  setMetaValue,
  type CatatanRecord,
} from '../db/database';
import { hashPin, verifyPin } from '../utils/pinCrypto';
import {
  getCooldownRemainingSeconds,
  registerFailedPinAttempt,
  shouldAutoLock,
} from '../utils/pinLockPolicy';
import { getTodayIsoDate } from '../utils/tanggal';

export type TabUtama = 'beranda' | 'profil';
export type FilterKategori = 'Semua' | 'Lihat' | 'Dengar' | 'Tulis' | 'Makan';
export type ModeTampilanBeranda = 'grid' | 'kalender';
export type AuthStage = 'loading' | 'setup-pin' | 'locked' | 'unlocked';

export type ActiveScreen =
  | { name: 'main' }
  | {
      name: 'editor';
      catatanId: string | null;
      initialMode: 'lihat' | 'edit';
      defaultDate?: string;
    }
  | { name: 'search' }
  | { name: 'sampah' };

export interface SnackbarState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface AppState {
  authStage: AuthStage;
  pinHash: string | null;
  failedAttempts: number;
  cooldownUntil: number;
  lastBackgroundAt: number | null;

  activeTab: TabUtama;
  activeScreen: ActiveScreen;
  filterKategori: FilterKategori;
  modeTampilan: ModeTampilanBeranda;
  selectedCalendarDate: string;
  isOnline: boolean;
  snackbar: SnackbarState | null;

  catatanList: CatatanRecord[];
  sampahList: CatatanRecord[];
  isLoadingNotes: boolean;

  initializeApp: () => Promise<void>;
  setupPin: (pin: string) => Promise<void>;
  submitPin: (pin: string) => Promise<{ ok: boolean; errorMessage?: string }>;
  lockApp: () => void;
  recordBackgroundTime: () => Promise<void>;
  checkAutoLockOnForeground: () => Promise<void>;
  resetLocalPinForTesting: () => Promise<void>;

  loadNotes: () => Promise<void>;
  saveCatatanLocal: (input: SaveCatatanInput) => Promise<CatatanRecord>;
  trashCatatan: (id: string) => Promise<void>;
  restoreCatatan: (id: string) => Promise<void>;

  setActiveTab: (tab: TabUtama) => void;
  openNewCatatan: (defaultDate?: string) => void;
  openExistingCatatan: (id: string) => void;
  openSearch: () => void;
  openSampah: () => void;
  closeSubScreen: () => void;

  setFilterKategori: (kategori: FilterKategori) => void;
  setModeTampilan: (mode: ModeTampilanBeranda) => void;
  setSelectedCalendarDate: (isoDate: string) => void;
  setOnlineStatus: (online: boolean) => void;
  showSnackbar: (message: string, actionLabel?: string, onAction?: () => void) => void;
  dismissSnackbar: () => void;
}

const BACKUP_BG_STORAGE_KEY = 'diary_last_bg_at';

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

export const useAppStore = create<AppState>((set, get) => ({
  authStage: 'loading',
  pinHash: null,
  failedAttempts: 0,
  cooldownUntil: 0,
  lastBackgroundAt: null,

  activeTab: 'beranda',
  activeScreen: { name: 'main' },
  filterKategori: 'Semua',
  modeTampilan: 'grid',
  selectedCalendarDate: getTodayIsoDate(),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  snackbar: null,

  catatanList: [],
  sampahList: [],
  isLoadingNotes: false,

  initializeApp: async () => {
    try {
      const [storedPinHash, storedAttempts, storedCooldown] = await Promise.all([
        getMetaValue(META_KEYS.PIN_HASH),
        getMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS),
        getMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
      ]);

      const failedAttempts = storedAttempts ? Number.parseInt(storedAttempts, 10) || 0 : 0;
      const cooldownUntil = storedCooldown ? Number.parseInt(storedCooldown, 10) || 0 : 0;

      const activeCooldownUntil = cooldownUntil > Date.now() ? cooldownUntil : 0;
      if (cooldownUntil > 0 && activeCooldownUntil === 0) {
        await deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL);
      }

      set({
        pinHash: storedPinHash,
        failedAttempts,
        cooldownUntil: activeCooldownUntil,
        authStage: storedPinHash ? 'locked' : 'setup-pin',
      });
    } catch {
      set({
        authStage: 'setup-pin',
      });
    }
  },

  setupPin: async (pin: string) => {
    const hashed = await hashPin(pin);
    await Promise.all([
      setMetaValue(META_KEYS.PIN_HASH, hashed),
      setMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS, '0'),
      deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
      deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT),
    ]);
    writeBackgroundFallback(null);

    set({
      pinHash: hashed,
      failedAttempts: 0,
      cooldownUntil: 0,
      lastBackgroundAt: null,
      authStage: 'unlocked',
      snackbar: { message: 'PIN 6 angka berhasil disimpan.' },
    });
    await get().loadNotes();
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
    const { pinHash } = get();
    if (!pinHash) return;
    writeBackgroundFallback(null);
    set({
      authStage: 'locked',
      lastBackgroundAt: null,
    });
  },

  recordBackgroundTime: async () => {
    const { authStage, pinHash } = get();
    if (!pinHash || authStage !== 'unlocked') return;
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
    const { authStage, pinHash, lastBackgroundAt } = get();
    if (!pinHash || authStage !== 'unlocked') return;

    let bgAt = lastBackgroundAt ?? readBackgroundFallback();
    if (bgAt === null) {
      const stored = await getMetaValue(META_KEYS.LAST_BACKGROUND_AT);
      if (stored) {
        const parsed = Number.parseInt(stored, 10);
        bgAt = Number.isFinite(parsed) ? parsed : null;
      }
    }

    if (shouldAutoLock(bgAt, Date.now())) {
      writeBackgroundFallback(null);
      await deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT);
      set({
        authStage: 'locked',
        lastBackgroundAt: null,
        snackbar: { message: 'Aplikasi dikunci otomatis setelah 5 menit tidak aktif.' },
      });
      return;
    }

    writeBackgroundFallback(null);
    set({ lastBackgroundAt: null });
    await deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT);
  },

  resetLocalPinForTesting: async () => {
    await Promise.all([
      deleteMetaValue(META_KEYS.PIN_HASH),
      deleteMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS),
      deleteMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
      deleteMetaValue(META_KEYS.LAST_BACKGROUND_AT),
    ]);
    writeBackgroundFallback(null);
    set({
      pinHash: null,
      failedAttempts: 0,
      cooldownUntil: 0,
      lastBackgroundAt: null,
      authStage: 'setup-pin',
      snackbar: { message: 'PIN lokal direset. Silakan buat PIN 6 angka baru.' },
    });
  },

  loadNotes: async () => {
    set({ isLoadingNotes: true });
    try {
      const [active, deleted] = await Promise.all([
        listActiveCatatan(),
        listDeletedCatatan(),
      ]);
      set({
        catatanList: active,
        sampahList: deleted,
        isLoadingNotes: false,
      });
    } catch {
      set({ isLoadingNotes: false });
    }
  },

  saveCatatanLocal: async (input) => {
    const saved = await saveCatatan(input);
    const [active, deleted] = await Promise.all([
      listActiveCatatan(),
      listDeletedCatatan(),
    ]);
    set({ catatanList: active, sampahList: deleted });
    return saved;
  },

  trashCatatan: async (id) => {
    await moveCatatanToTrash(id);
    const [active, deleted] = await Promise.all([
      listActiveCatatan(),
      listDeletedCatatan(),
    ]);
    set({
      catatanList: active,
      sampahList: deleted,
      activeScreen: { name: 'main' },
      snackbar: {
        message: 'Catatan dipindahkan ke Sampah.',
        actionLabel: 'Urungkan',
        onAction: () => {
          void get().restoreCatatan(id);
        },
      },
    });
  },

  restoreCatatan: async (id) => {
    await restoreCatatanFromTrash(id);
    const [active, deleted] = await Promise.all([
      listActiveCatatan(),
      listDeletedCatatan(),
    ]);
    set({
      catatanList: active,
      sampahList: deleted,
      snackbar: { message: 'Catatan berhasil dipulihkan.' },
    });
  },

  setActiveTab: (tab) => set({ activeTab: tab, activeScreen: { name: 'main' } }),

  openNewCatatan: (defaultDate) =>
    set({
      activeScreen: {
        name: 'editor',
        catatanId: null,
        initialMode: 'edit',
        defaultDate: defaultDate ?? getTodayIsoDate(),
      },
    }),

  openExistingCatatan: (id) =>
    set({
      activeScreen: {
        name: 'editor',
        catatanId: id,
        initialMode: 'lihat',
      },
    }),

  openSearch: () => set({ activeScreen: { name: 'search' } }),
  openSampah: () => set({ activeScreen: { name: 'sampah' } }),
  closeSubScreen: () => set({ activeScreen: { name: 'main' } }),

  setFilterKategori: (kategori) => set({ filterKategori: kategori }),
  setModeTampilan: (mode) => set({ modeTampilan: mode }),
  setSelectedCalendarDate: (isoDate) => set({ selectedCalendarDate: isoDate }),
  setOnlineStatus: (online) => set({ isOnline: online }),
  showSnackbar: (message, actionLabel, onAction) =>
    set({ snackbar: { message, actionLabel, onAction } }),
  dismissSnackbar: () => set({ snackbar: null }),
}));
