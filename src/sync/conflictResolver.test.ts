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
    statusCatatan: 'aktif',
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

describe('Status catatan di Sampah (soft delete & buang permanen)', () => {
  it('menarik catatan yang sudah dibuang permanen dari perangkat lain', () => {
    const local = makeNote({ updatedAt: '2026-12-01T08:00:00.000Z' });
    const remote = makeNote({
      judul: '',
      kontenHtml: '',
      teksPolos: '',
      isDeleted: true,
      deletedAt: null,
      statusCatatan: 'dibuang',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: false,
      lastSyncedUpdatedAt: '2026-12-01T07:00:00.000Z',
      conflictCopyId: 'copy-4',
    });

    expect(result.action).toBe('pull-remote');
    expect(result.winningRecord.statusCatatan).toBe('dibuang');
    expect(result.conflictCopy).toBeNull();
  });

  it('mendorong status buang permanen dari lokal tanpa membuat salinan konflik', () => {
    const local = makeNote({
      judul: '',
      kontenHtml: '',
      teksPolos: '',
      isDeleted: true,
      deletedAt: null,
      statusCatatan: 'dibuang',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const remote = makeNote({
      judul: 'Catatan Lama',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: true,
      lastSyncedUpdatedAt: '2026-12-01T07:00:00.000Z',
      conflictCopyId: 'copy-5',
    });

    expect(result.action).toBe('push-local');
    expect(result.winningRecord.statusCatatan).toBe('dibuang');
    expect(result.conflictCopy).toBeNull();
  });

  it('tidak menghasilkan salinan konflik saat kedua sisi sudah dibuang permanen', () => {
    const local = makeNote({
      isDeleted: true,
      deletedAt: null,
      statusCatatan: 'dibuang',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const remote = makeNote({
      isDeleted: true,
      deletedAt: null,
      statusCatatan: 'dibuang',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: true,
      lastSyncedUpdatedAt: '2026-12-01T07:00:00.000Z',
      conflictCopyId: 'copy-6',
    });

    expect(result.action).toBe('noop');
    expect(result.conflictCopy).toBeNull();
  });

  it('mendeteksi perubahan lampiranIds sebagai perbedaan bermakna dan tidak menganggap noop', () => {
    const local = makeNote({
      lampiranIds: ['med-1', 'med-2'],
      updatedAt: '2026-12-01T09:05:00.000Z',
    });
    const remote = makeNote({
      lampiranIds: ['med-1'],
      updatedAt: '2026-12-01T08:00:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: true,
      lastSyncedUpdatedAt: '2026-12-01T08:00:00.000Z',
      conflictCopyId: 'copy-7',
    });

    expect(result.action).toBe('push-local');
    expect(result.winningRecord.lampiranIds).toEqual(['med-1', 'med-2']);
    expect(result.conflictCopy).toBeNull();
  });

  it('mendeteksi perubahan statusCatatan menjadi diarsipkan saat sinkronisasi', () => {
    const local = makeNote({
      statusCatatan: 'diarsipkan',
      isDeleted: false,
      updatedAt: '2026-12-06T07:10:00.000Z',
    });
    const remote = makeNote({
      statusCatatan: 'aktif',
      isDeleted: false,
      updatedAt: '2026-12-06T07:00:00.000Z',
    });

    const result = resolveNoteConflict({
      local,
      remote,
      hasPendingLocalOutbox: true,
      lastSyncedUpdatedAt: '2026-12-06T07:00:00.000Z',
      conflictCopyId: 'copy-8',
    });

    expect(result.action).toBe('push-local');
    expect(result.winningRecord.statusCatatan).toBe('diarsipkan');
    expect(result.conflictCopy).toBeNull();
  });
});
