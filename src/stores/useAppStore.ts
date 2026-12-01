import { create } from 'zustand';
import { deleteMetaValue, getMetaValue, META_KEYS, setMetaValue } from '../db/database';
import { hashPin, verifyPin } from '../utils/pinCrypto';
import {
  getCooldownRemainingSeconds,
  registerFailedPinAttempt,
  shouldAutoLock,
} from '../utils/pinLockPolicy';

export type TabUtama = 'beranda' | 'profil';
export type FilterKategori = 'Semua' | 'Lihat' | 'Dengar' | 'Tulis' | 'Makan';
export type ModeTampilanBeranda = 'grid' | 'kalender';
export type AuthStage = 'loading' | 'setup-pin' | 'locked' | 'unlocked';

interface AppState {
  authStage: AuthStage;
  pinHash: string | null;
  failedAttempts: number;
  cooldownUntil: number;
  lastBackgroundAt: number | null;

  activeTab: TabUtama;
  filterKategori: FilterKategori;
  modeTampilan: ModeTampilanBeranda;
  isOnline: boolean;
  snackbarMessage: string | null;

  initializeApp: () => Promise<void>;
  setupPin: (pin: string) => Promise<void>;
  submitPin: (pin: string) => Promise<{ ok: boolean; errorMessage?: string }>;
  lockApp: () => void;
  recordBackgroundTime: () => Promise<void>;
  checkAutoLockOnForeground: () => Promise<void>;
  resetLocalPinForTesting: () => Promise<void>;

  setActiveTab: (tab: TabUtama) => void;
  setFilterKategori: (kategori: FilterKategori) => void;
  setModeTampilan: (mode: ModeTampilanBeranda) => void;
  setOnlineStatus: (online: boolean) => void;
  showSnackbar: (message: string) => void;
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
  filterKategori: 'Semua',
  modeTampilan: 'grid',
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  snackbarMessage: null,

  initializeApp: async () => {
    try {
      const [storedPinHash, storedAttempts, storedCooldown] = await Promise.all([
        getMetaValue(META_KEYS.PIN_HASH),
        getMetaValue(META_KEYS.PIN_FAILED_ATTEMPTS),
        getMetaValue(META_KEYS.PIN_COOLDOWN_UNTIL),
      ]);

      const failedAttempts = storedAttempts ? Number.parseInt(storedAttempts, 10) || 0 : 0;
      const cooldownUntil = storedCooldown ? Number.parseInt(storedCooldown, 10) || 0 : 0;

      // Pastikan cooldown yang sudah lewat dibersihkan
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
      snackbarMessage: 'PIN 6 angka berhasil disimpan.',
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
        snackbarMessage: 'Aplikasi dikunci otomatis setelah 5 menit tidak aktif.',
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
      snackbarMessage: 'PIN lokal direset. Silakan buat PIN 6 angka baru.',
    });
  },

  setActiveTab: (tab) => set({ activeTab: tab }),
  setFilterKategori: (kategori) => set({ filterKategori: kategori }),
  setModeTampilan: (mode) => set({ modeTampilan: mode }),
  setOnlineStatus: (online) => set({ isOnline: online }),
  showSnackbar: (message) => set({ snackbarMessage: message }),
  dismissSnackbar: () => set({ snackbarMessage: null }),
}));
