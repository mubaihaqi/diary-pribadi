export interface MindnotesHistoryState {
  mindnotesRoot?: boolean;
  mindnotesGuard?: boolean;
  screen?: string;
}

/**
 * Memastikan entri history dasar (Beranda) tertanda pada tumpukan paling bawah.
 */
export function ensureRootHistoryEntry(): void {
  if (typeof window === 'undefined' || !window.history) return;
  const current = window.history.state as MindnotesHistoryState | null;
  if (!current?.mindnotesRoot && !current?.mindnotesGuard) {
    window.history.replaceState(
      { mindnotesRoot: true, screen: 'beranda' } satisfies MindnotesHistoryState,
      '',
      `${window.location.pathname}${window.location.search}`
    );
  }
}

/**
 * Menjaga entri dummy/penjaga gesture back tetap aktif di atas entri Beranda,
 * agar swipe back di Mode Edit maupun Mode Lihat selalu kembali ke Beranda dan tidak keluar aplikasi.
 */
export function ensureSubViewHistoryEntry(screen: string): void {
  if (typeof window === 'undefined' || !window.history) return;
  ensureRootHistoryEntry();
  const current = window.history.state as MindnotesHistoryState | null;
  const targetHash = `#${screen}`;
  const targetUrl = `${window.location.pathname}${window.location.search}${targetHash}`;

  if (!current?.mindnotesGuard) {
    window.history.pushState(
      { mindnotesGuard: true, screen } satisfies MindnotesHistoryState,
      '',
      targetUrl
    );
  } else if (current.screen !== screen || window.location.hash !== targetHash) {
    window.history.replaceState(
      { mindnotesGuard: true, screen } satisfies MindnotesHistoryState,
      '',
      targetUrl
    );
  }
}

/**
 * Membersihkan hash sub-layar saat sudah kembali ke entri root Beranda.
 */
export function clearSubViewHashIfNeeded(): void {
  if (typeof window === 'undefined' || !window.history) return;
  const current = window.history.state as MindnotesHistoryState | null;
  if (window.location.hash || !current?.mindnotesRoot) {
    window.history.replaceState(
      { mindnotesRoot: true, screen: 'beranda' } satisfies MindnotesHistoryState,
      '',
      `${window.location.pathname}${window.location.search}`
    );
  }
}
