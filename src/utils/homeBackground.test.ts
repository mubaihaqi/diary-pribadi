import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HOME_BACKGROUND_SETTINGS,
  HOME_BG_MAX_BLUR,
  HOME_BG_MAX_DIM,
  PROFIL_BG_BLUR_PX,
  isValidBackgroundDataUrl,
  normalizeHomeBackgroundSettings,
  parseHomeBackgroundSettings,
  processBackgroundImageFile,
} from './homeBackground';

describe('homeBackground utilities', () => {
  it('menormalkan rentang redup, blur, serta mendukung kombinasi bebas matte dan beralur', () => {
    expect(normalizeHomeBackgroundSettings(null)).toEqual(DEFAULT_HOME_BACKGROUND_SETTINGS);
    expect(
      normalizeHomeBackgroundSettings({
        dimPercent: 150,
        blurPx: -5,
        matte: true,
        grooved: false,
      }),
    ).toEqual({
      dimPercent: HOME_BG_MAX_DIM,
      blurPx: 0,
      matte: true,
      grooved: false,
    });

    expect(
      normalizeHomeBackgroundSettings({
        dimPercent: -10,
        blurPx: 40,
        matte: true,
        grooved: true,
      }),
    ).toEqual({
      dimPercent: 0,
      blurPx: HOME_BG_MAX_BLUR,
      matte: true,
      grooved: true,
    });

    expect(PROFIL_BG_BLUR_PX).toBeGreaterThanOrEqual(6);
    expect(PROFIL_BG_BLUR_PX).toBeLessThanOrEqual(10);
  });

  it('mem-parsing JSON pengaturan latar dengan fallback aman', () => {
    expect(parseHomeBackgroundSettings(null)).toEqual(DEFAULT_HOME_BACKGROUND_SETTINGS);
    expect(parseHomeBackgroundSettings('{bukan-json')).toEqual(DEFAULT_HOME_BACKGROUND_SETTINGS);
    expect(
      parseHomeBackgroundSettings(
        JSON.stringify({ dimPercent: 45, blurPx: 12, matte: false, grooved: true }),
      ),
    ).toEqual({
      dimPercent: 45,
      blurPx: 12,
      matte: false,
      grooved: true,
    });
  });

  it('memvalidasi data URL gambar yang aman saja', () => {
    expect(isValidBackgroundDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(true);
    expect(isValidBackgroundDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isValidBackgroundDataUrl('data:image/webp;base64,UklGRh4=')).toBe(true);

    expect(isValidBackgroundDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isValidBackgroundDataUrl('https://example.com/foto.jpg')).toBe(false);
    expect(isValidBackgroundDataUrl('javascript:alert(1)')).toBe(false);
    expect(isValidBackgroundDataUrl('')).toBe(false);
  });

  it('menolak berkas kosong, SVG, atau non-gambar saat unggah', async () => {
    await expect(
      processBackgroundImageFile(new File([], 'kosong.jpg', { type: 'image/jpeg' })),
    ).rejects.toThrow();

    await expect(
      processBackgroundImageFile(
        new File(['<svg></svg>'], 'vektor.svg', { type: 'image/svg+xml' }),
      ),
    ).rejects.toThrow();

    await expect(
      processBackgroundImageFile(new File(['halo'], 'catatan.txt', { type: 'text/plain' })),
    ).rejects.toThrow();
  });
});
