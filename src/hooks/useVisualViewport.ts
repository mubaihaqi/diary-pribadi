import { useEffect, useState } from 'react';

export interface VisualViewportMetrics {
  /** Tinggi area layar yang terlihat di atas keyboard virtual (px). */
  viewportHeight: number;
  /** Pergeseran atas viewport visual saat halaman tergeser (px). */
  offsetTop: number;
  /** Perkiraan tinggi keyboard virtual pada mode resizes-visual (px). */
  keyboardHeight: number;
  /** True bila keyboard virtual terdeteksi aktif (> 120px). */
  isKeyboardOpen: boolean;
}

const KEYBOARD_THRESHOLD_PX = 120;

export function computeVisualViewportMetrics(params: {
  innerHeight: number;
  visualHeight?: number;
  visualOffsetTop?: number;
}): VisualViewportMetrics {
  const innerHeight = Math.max(0, Math.round(params.innerHeight));
  const viewportHeight =
    typeof params.visualHeight === 'number' && Number.isFinite(params.visualHeight)
      ? Math.max(0, Math.round(params.visualHeight))
      : innerHeight;
  const offsetTop =
    typeof params.visualOffsetTop === 'number' && Number.isFinite(params.visualOffsetTop)
      ? Math.max(0, Math.round(params.visualOffsetTop))
      : 0;
  const keyboardHeight = Math.max(0, innerHeight - (viewportHeight + offsetTop));

  return {
    viewportHeight,
    offsetTop,
    keyboardHeight,
    isKeyboardOpen: keyboardHeight > KEYBOARD_THRESHOLD_PX,
  };
}

function readCurrentMetrics(): VisualViewportMetrics {
  if (typeof window === 'undefined') {
    return {
      viewportHeight: 800,
      offsetTop: 0,
      keyboardHeight: 0,
      isKeyboardOpen: false,
    };
  }
  const vv = window.visualViewport;
  return computeVisualViewportMetrics({
    innerHeight: window.innerHeight,
    visualHeight: vv?.height,
    visualOffsetTop: vv?.offsetTop,
  });
}

/**
 * Memantau ukuran visualViewport agar toolbar melayang, modal input, dan area ketik
 * tidak tertutup keyboard virtual di Chrome Android maupun Safari iOS.
 */
export function useVisualViewport(): VisualViewportMetrics {
  const [metrics, setMetrics] = useState<VisualViewportMetrics>(() => readCurrentMetrics());

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const update = () => {
      const next = readCurrentMetrics();
      setMetrics((prev) =>
        prev.viewportHeight === next.viewportHeight &&
        prev.offsetTop === next.offsetTop &&
        prev.keyboardHeight === next.keyboardHeight &&
        prev.isKeyboardOpen === next.isKeyboardOpen
          ? prev
          : next
      );
    };

    update();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);

    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return metrics;
}
