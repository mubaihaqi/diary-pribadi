import { describe, expect, it } from 'vitest';
import { computeVisualViewportMetrics } from './useVisualViewport';

describe('computeVisualViewportMetrics', () => {
  it('mengembalikan keyboard tertutup bila tinggi visual sama dengan innerHeight', () => {
    expect(
      computeVisualViewportMetrics({ innerHeight: 844, visualHeight: 844, visualOffsetTop: 0 })
    ).toEqual({
      viewportHeight: 844,
      offsetTop: 0,
      keyboardHeight: 0,
      isKeyboardOpen: false,
    });
  });

  it('mengabaikan perubahan minor bar alamat browser (< 120px)', () => {
    expect(
      computeVisualViewportMetrics({ innerHeight: 844, visualHeight: 780, visualOffsetTop: 0 })
    ).toEqual({
      viewportHeight: 780,
      offsetTop: 0,
      keyboardHeight: 64,
      isKeyboardOpen: false,
    });
  });

  it('mendeteksi keyboard virtual saat visualViewport menyusut drastis', () => {
    expect(
      computeVisualViewportMetrics({ innerHeight: 844, visualHeight: 500, visualOffsetTop: 12 })
    ).toEqual({
      viewportHeight: 500,
      offsetTop: 12,
      keyboardHeight: 332,
      isKeyboardOpen: true,
    });
  });
});
