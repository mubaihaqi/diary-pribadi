export const AUTO_LOCK_MS = 5 * 60 * 1000; // 5 menit di latar belakang
export const MAX_PIN_ATTEMPTS = 5;
export const COOLDOWN_MS = 30 * 1000; // Jeda 30 detik setelah 5 kali salah

export interface PinAttemptState {
  failedAttempts: number;
  cooldownUntil: number;
}

export function shouldAutoLock(lastBackgroundAt: number | null, now: number = Date.now()): boolean {
  if (lastBackgroundAt === null || !Number.isFinite(lastBackgroundAt)) {
    return false;
  }
  return now - lastBackgroundAt >= AUTO_LOCK_MS;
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
