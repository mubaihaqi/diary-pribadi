import { describe, expect, it } from 'vitest';
import type { CatatanRecord } from '../db/database';
import { computeNextRetryTimestamp, resolveNoteConflict } from './conflictResolver';

function makeNote(overrides: Partial<CatatanRecord> = {}): CatatanRecord {
  return {
    id: 'note-1',
    tanggal: '2026-12-01',
    kategori: 'Tulis',
    judul: 'Judul Awal',
    kontenHtml: '<p>Isi awal</p>',
    teksPolos: 'Isi awal',
    font: 'Sans',
    lampiranIds: [],
    createdAt: '2026-12-01T07:00:00.000Z',
    updatedAt: '2026-12-01T07:00:00.000Z',
    isDeleted: false,
    deletedAt: null,
    ...overrides,
  };
}

describe('Resolusi konflik sinkronisasi', () => {
  it('menarik pembaruan remote bila tidak ada suntingan lokal tertunda', () => {
    const local = makeNote({ updatedAt: '2026-12-01T08:00:00.000Z' });
    const remote = makeNote({
      judul: 'Judul Dari Tablet',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: false,
      lastSyncedUpdatedAt: '2026-12-01T08:00:00.000Z',
      conflictCopyId: 'copy-1',
    });

    expect(result.action).toBe('pull-remote');
    expect(result.winningRecord.judul).toBe('Judul Dari Tablet');
    expect(result.conflictCopy).toBeNull();
  });

  it('memenangkan remote yang lebih baru dan mengamankan teks lokal sebagai salinan konflik', () => {
    const local = makeNote({
      judul: 'Suntingan HP',
      kontenHtml: '<p>Versi HP</p>',
      teksPolos: 'Versi HP',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const remote = makeNote({
      judul: 'Suntingan Tablet',
      kontenHtml: '<p>Versi Tablet</p>',
      teksPolos: 'Versi Tablet',
      updatedAt: '2026-12-01T09:05:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: true,
      lastSyncedUpdatedAt: '2026-12-01T07:00:00.000Z',
      conflictCopyId: 'copy-2',
      nowIso: '2026-12-01T09:06:00.000Z',
    });

    expect(result.action).toBe('conflict-remote-wins');
    expect(result.winningRecord.judul).toBe('Suntingan Tablet');
    expect(result.conflictCopy?.id).toBe('copy-2');
    expect(result.conflictCopy?.judul).toBe('[Salinan konflik] Suntingan HP');
    expect(result.conflictCopy?.teksPolos).toBe('Versi HP');
  });

  it('memenangkan lokal yang lebih baru dan mengamankan versi remote sebagai salinan konflik', () => {
    const local = makeNote({
      judul: 'Suntingan HP Lebih Baru',
      kontenHtml: '<p>Versi HP baru</p>',
      teksPolos: 'Versi HP baru',
      updatedAt: '2026-12-01T09:10:00.000Z',
    });
    const remote = makeNote({
      judul: 'Suntingan Tablet Lama',
      kontenHtml: '<p>Versi Tablet lama</p>',
      teksPolos: 'Versi Tablet lama',
      updatedAt: '2026-12-01T09:05:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: true,
      lastSyncedUpdatedAt: '2026-12-01T07:00:00.000Z',
      conflictCopyId: 'copy-3',
    });

    expect(result.action).toBe('conflict-local-wins');
    expect(result.winningRecord.judul).toBe('Suntingan HP Lebih Baru');
    expect(result.conflictCopy?.judul).toBe('[Salinan konflik] Suntingan Tablet Lama');
    expect(result.conflictCopy?.teksPolos).toBe('Versi Tablet lama');
  });

  it('menghitung backoff bertahap dengan batas maksimal 5 menit', () => {
    const t0 = 1_000_000;
    expect(computeNextRetryTimestamp(0, t0) - t0).toBe(2_000);
    expect(computeNextRetryTimestamp(1, t0) - t0).toBe(4_000);
    expect(computeNextRetryTimestamp(2, t0) - t0).toBe(8_000);
    expect(computeNextRetryTimestamp(10, t0) - t0).toBe(300_000);
  });
});
