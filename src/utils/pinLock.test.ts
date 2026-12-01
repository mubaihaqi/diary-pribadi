import { describe, expect, it } from 'vitest';
import { DAFTAR_KUTIPAN, pilihKutipanAcak } from '../data/kutipan';
import { hashPin, isValidPinFormat, verifyPin } from './pinCrypto';
import {
  AUTO_LOCK_MS,
  COOLDOWN_MS,
  getCooldownRemainingSeconds,
  MAX_PIN_ATTEMPTS,
  registerFailedPinAttempt,
  shouldAutoLock,
} from './pinLockPolicy';

describe('Keamanan PIN 6 angka', () => {
  it('memvalidasi format tepat 6 angka', () => {
    expect(isValidPinFormat('123456')).toBe(true);
    expect(isValidPinFormat('000000')).toBe(true);
    expect(isValidPinFormat('12345')).toBe(false);
    expect(isValidPinFormat('1234567')).toBe(false);
    expect(isValidPinFormat('12a456')).toBe(false);
  });

  it('menghasilkan hash PBKDF2 dengan salt unik dan memverifikasi dengan benar', async () => {
    const hash1 = await hashPin('246810');
    const hash2 = await hashPin('246810');

    expect(hash1).not.toBe(hash2);
    expect(hash1.startsWith('pbkdf2:')).toBe(true);
    expect(await verifyPin('246810', hash1)).toBe(true);
    expect(await verifyPin('246810', hash2)).toBe(true);
    expect(await verifyPin('111111', hash1)).toBe(false);
  });

  it('mengunci otomatis setelah tepat 5 menit di latar belakang', () => {
    const t0 = 1_000_000;
    expect(shouldAutoLock(null, t0)).toBe(false);
    expect(shouldAutoLock(t0, t0 + AUTO_LOCK_MS - 1)).toBe(false);
    expect(shouldAutoLock(t0, t0 + AUTO_LOCK_MS)).toBe(true);
  });

  it('memicu jeda cooldown setelah 5 kali salah berturut-turut', () => {
    const now = 2_000_000;
    let state = { failedAttempts: 0, cooldownUntil: 0 };

    for (let i = 1; i < MAX_PIN_ATTEMPTS; i += 1) {
      const res = registerFailedPinAttempt(state, now);
      expect(res.triggeredCooldown).toBe(false);
      expect(res.failedAttempts).toBe(i);
      state = { failedAttempts: res.failedAttempts, cooldownUntil: res.cooldownUntil };
    }

    const fifth = registerFailedPinAttempt(state, now);
    expect(fifth.triggeredCooldown).toBe(true);
    expect(fifth.failedAttempts).toBe(0);
    expect(fifth.cooldownUntil).toBe(now + COOLDOWN_MS);
    expect(getCooldownRemainingSeconds(fifth.cooldownUntil, now)).toBe(30);
  });
});

describe('Daftar 30 kutipan motivasi', () => {
  it('memuat tepat 30 kutipan dan memilih acak selain kutipan sebelumnya', () => {
    expect(DAFTAR_KUTIPAN).toHaveLength(30);
    for (let i = 0; i < 15; i += 1) {
      const picked = pilihKutipanAcak(1);
      expect(picked.id).not.toBe(1);
    }
  });
});
