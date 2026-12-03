export type AutoLockTimeoutOption = 'segera' | '1m' | '5m' | 'tidak-pernah';

export const AUTO_LOCK_MS = 5 * 60 * 1000; // Default 5 menit di latar belakang
export const MAX_PIN_ATTEMPTS = 5;
export const COOLDOWN_MS = 30 * 1000; // Jeda 30 detik setelah 5 kali salah

export const AUTO_LOCK_OPTIONS: ReadonlyArray<{
  id: AutoLockTimeoutOption;
  label: string;
  shortLabel: string;
  ms: number | null;
}> = [
  { id: 'segera', label: 'Segera saat keluar', shortLabel: 'Segera', ms: 0 },
  { id: '1m', label: 'Setelah 1 menit', shortLabel: '1 menit', ms: 60 * 1000 },
  { id: '5m', label: 'Setelah 5 menit', shortLabel: '5 menit', ms: AUTO_LOCK_MS },
  { id: 'tidak-pernah', label: 'Jangan pernah', shortLabel: 'Jangan pernah', ms: null },
];

export function parseAutoLockTimeout(raw: string | null | undefined): AutoLockTimeoutOption {
  if (raw === 'segera' || raw === '1m' || raw === '5m' || raw === 'tidak-pernah') {
    return raw;
  }
  return '5m';
}

export function getAutoLockOption(id: AutoLockTimeoutOption) {
  return AUTO_LOCK_OPTIONS.find((opt) => opt.id === id) ?? AUTO_LOCK_OPTIONS[2];
}

export interface PinAttemptState {
  failedAttempts: number;
  cooldownUntil: number;
}

export function shouldAutoLock(
  lastBackgroundAt: number | null,
  now: number = Date.now(),
  timeout: AutoLockTimeoutOption = '5m'
): boolean {
  const option = getAutoLockOption(timeout);
  if (option.ms === null) {
    return false;
  }
  if (lastBackgroundAt === null || !Number.isFinite(lastBackgroundAt)) {
    return false;
  }
  return now - lastBackgroundAt >= option.ms;
}

export function getCooldownRemainingSeconds(cooldownUntil: number, now: number = Date.now()): number {
  if (cooldownUntil <= now) return 0;
  return Math.ceil((cooldownUntil - now) / 1000);
}

export function registerFailedPinAttempt(
  current: PinAttemptState,
  now: number = Date.now()
): PinAttemptState & { triggeredCooldown: boolean } {
  const nextAttempts = current.failedAttempts + 1;
  if (nextAttempts >= MAX_PIN_ATTEMPTS) {
    return {
      failedAttempts: 0,
      cooldownUntil: now + COOLDOWN_MS,
      triggeredCooldown: true,
    };
  }
  return {
    failedAttempts: nextAttempts,
    cooldownUntil: 0,
    triggeredCooldown: false,
  };
}
