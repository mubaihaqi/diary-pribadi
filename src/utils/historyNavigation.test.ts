// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSubViewHashIfNeeded,
  ensureRootHistoryEntry,
  ensureSubViewHistoryEntry,
  type MindnotesHistoryState,
} from './historyNavigation';

describe('Penjaga history gesture back Mindnotes', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('menandai root Beranda dan menjaga entri penjaga tetap aktif saat transisi Edit ke Lihat', () => {
    const startLength = window.history.length;

    ensureRootHistoryEntry();
    expect((window.history.state as MindnotesHistoryState | null)?.mindnotesRoot).toBe(true);

    ensureSubViewHistoryEntry('editor');
    expect(window.history.length).toBe(startLength + 1);
    expect(window.location.hash).toBe('#editor');
    expect((window.history.state as MindnotesHistoryState | null)?.mindnotesGuard).toBe(true);

    // Transisi Mode Edit -> Mode Lihat setelah menekan tombol Simpan (✓)
    ensureSubViewHistoryEntry('lihat');
    expect(window.history.length).toBe(startLength + 1);
    expect(window.location.hash).toBe('#lihat');
    expect((window.history.state as MindnotesHistoryState | null)?.mindnotesGuard).toBe(true);
    expect((window.history.state as MindnotesHistoryState | null)?.screen).toBe('lihat');
  });

  it('membersihkan hash sub-layar saat kembali ke root Beranda', () => {
    ensureSubViewHistoryEntry('lihat');
    expect(window.location.hash).toBe('#lihat');

    clearSubViewHashIfNeeded();
    expect(window.location.hash).toBe('');
    expect((window.history.state as MindnotesHistoryState | null)?.mindnotesRoot).toBe(true);
  });
});
