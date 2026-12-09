// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { CatatanRecord, PoinRecord } from '../db/database';
import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  buildBackupPayload,
  createBackupFilename,
  parseAndValidateBackupJson,
  planBackupMerge,
} from './backupUtils';
import * as catatanRepo from '../db/catatanRepo';

function makeSampleNote(overrides: Partial<CatatanRecord> = {}): CatatanRecord {
  return {
    id: 'note-1',
    tanggal: '2026-12-02',
    kategori: 'Tulis',
    judul: 'Catatan Pagi',
    kontenHtml: '<p>Halo dunia</p>',
    teksPolos: 'Halo dunia',
    font: 'Sans',
    lampiranIds: [],
    createdAt: '2026-12-02T01:00:00.000Z',
    updatedAt: '2026-12-02T02:00:00.000Z',
    isDeleted: false,
    deletedAt: null,
    statusCatatan: 'aktif',
    ...overrides,
  };
}

describe('buildBackupPayload', () => {
  it('menyusun payload JSON versi 1 yang terurut tanpa rahasia', () => {
    const older = makeSampleNote({ id: 'n-old', tanggal: '2026-11-30' });
    const newer = makeSampleNote({ id: 'n-new', tanggal: '2026-12-02' });
    const payload = buildBackupPayload([older, newer]);

    expect(payload.app).toBe(BACKUP_APP_ID);
    expect(payload.formatVersion).toBe(BACKUP_FORMAT_VERSION);
    expect(payload.totalCatatan).toBe(2);
    expect(payload.catatan.map((n) => n.id)).toEqual(['n-new', 'n-old']);
  });

  it('membuat nama file dengan format tanggal YYYY-MM-DD', () => {
    const filename = createBackupFilename(new Date('2026-12-02T10:00:00+07:00'));
    expect(filename).toBe('mindnotes-cadangan-2026-12-02.json');
  });

  it('tetap menerima berkas cadangan lama berlabel diary-pribadi', () => {
    const legacy = {
      ...buildBackupPayload([makeSampleNote()]),
      app: 'diary-pribadi',
    };
    const res = parseAndValidateBackupJson(JSON.stringify(legacy));
    expect(res.ok).toBe(true);
  });
});

describe('parseAndValidateBackupJson', () => {
  it('menerima file cadangan valid dan menyaring HTML berbahaya', () => {
    const payload = buildBackupPayload([
      makeSampleNote({
        kontenHtml: '<p>Aman</p><script>alert(1)</script>',
        teksPolos: '',
      }),
    ]);

    const res = parseAndValidateBackupJson(JSON.stringify(payload));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.notes).toHaveLength(1);
      expect(res.notes[0].kontenHtml).toBe('<p>Aman</p>');
      expect(res.notes[0].teksPolos).toBe('Aman');
    }
  });

  it('menolak JSON rusak, struktur salah, atau catatan cacat', () => {
    expect(parseAndValidateBackupJson('{rusak').ok).toBe(false);
    expect(parseAndValidateBackupJson(JSON.stringify({ app: 'lain', catatan: [] })).ok).toBe(false);
    expect(parseAndValidateBackupJson(JSON.stringify({ app: BACKUP_APP_ID, catatan: [] })).ok).toBe(
      false,
    );

    const invalidNoteRes = parseAndValidateBackupJson(
      JSON.stringify({
        app: BACKUP_APP_ID,
        formatVersion: 1,
        catatan: [{ id: 'x', tanggal: 'bukan-tanggal', kategori: 'Tulis' }],
      }),
    );
    expect(invalidNoteRes.ok).toBe(false);
    if (!invalidNoteRes.ok) {
      expect(invalidNoteRes.errorMessage).toContain('catatan ke-1');
    }
  });
});

describe('planBackupMerge', () => {
  it('menambahkan catatan baru, memperbarui yang lebih baru, dan melewati lokal terbaru/dibuang', () => {
    const localExistingNewer = makeSampleNote({
      id: 'same-newer-local',
      updatedAt: '2026-12-02T08:00:00.000Z',
    });
    const localExistingOlder = makeSampleNote({
      id: 'same-older-local',
      updatedAt: '2026-12-02T01:00:00.000Z',
    });
    const localDiscarded = makeSampleNote({
      id: 'discarded-local',
      isDeleted: true,
      statusCatatan: 'dibuang',
      updatedAt: '2026-12-02T01:00:00.000Z',
    });

    const importedFresh = makeSampleNote({ id: 'fresh-import' });
    const importedOlder = makeSampleNote({
      id: 'same-newer-local',
      updatedAt: '2026-12-02T03:00:00.000Z',
    });
    const importedNewer = makeSampleNote({
      id: 'same-older-local',
      judul: 'Versi Cadangan Lebih Baru',
      updatedAt: '2026-12-02T09:00:00.000Z',
    });
    const importedForDiscarded = makeSampleNote({
      id: 'discarded-local',
      updatedAt: '2026-12-02T10:00:00.000Z',
    });

    const plan = planBackupMerge(
      [localExistingNewer, localExistingOlder, localDiscarded],
      [importedFresh, importedOlder, importedNewer, importedForDiscarded],
    );

    expect(plan.addedCount).toBe(1);
    expect(plan.updatedCount).toBe(1);
    expect(plan.skippedCount).toBe(2);
    expect(plan.recordsToUpsert.map((n) => n.id)).toEqual(['fresh-import', 'same-older-local']);
  });

  it('tidak memiliki circular dependency saat diimpor bersama catatanRepo', () => {
    expect(catatanRepo.KategoriSchema.parse('Tulis')).toBe('Tulis');
    expect(typeof catatanRepo.mergeImportedCatatanWithOutbox).toBe('function');
  });

  it('memvalidasi dan mempertahankan status diarsipkan saat ekspor dan impor cadangan', () => {
    const archivedNote = makeSampleNote({
      id: 'archived-note-1',
      statusCatatan: 'diarsipkan',
      isDeleted: false,
      deletedAt: null,
    });
    const payload = buildBackupPayload([archivedNote]);
    const parsed = parseAndValidateBackupJson(JSON.stringify(payload));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.notes[0].statusCatatan).toBe('diarsipkan');
      expect(parsed.notes[0].isDeleted).toBe(false);
      expect(parsed.notes[0].deletedAt).toBeNull();
    }
  });

  it('tetap mengimpor cadangan formatVersion 1 tanpa poin dan memvalidasi formatVersion 2 dengan poin', () => {
    const v1Json = JSON.stringify({
      app: BACKUP_APP_ID,
      formatVersion: 1,
      exportedAt: '2026-12-02T03:00:00.000Z',
      totalCatatan: 1,
      catatan: [makeSampleNote({ teksPolos: 'satu '.repeat(30).trim() })],
    });
    const parsedV1 = parseAndValidateBackupJson(v1Json);
    expect(parsedV1.ok).toBe(true);
    if (parsedV1.ok) {
      // Impor v1 tidak membuat/menambah baris poin baru dari teks catatan
      expect(parsedV1.poin).toEqual([]);
    }

    const poinRows: PoinRecord[] = [
      {
        id: 'dapat:catatan:note-1',
        tanggal: '2026-12-09',
        jenis: 'dapat',
        sumber: 'catatan',
        refId: 'note-1',
        poin: 3,
        createdAt: '2026-12-09T01:00:00.000Z',
        updatedAt: '2026-12-09T01:00:00.000Z',
      },
      {
        id: 'dapat:catatan:note-1',
        tanggal: '2026-12-09',
        jenis: 'dapat',
        sumber: 'catatan',
        refId: 'note-1',
        poin: 5,
        createdAt: '2026-12-09T01:00:00.000Z',
        updatedAt: '2026-12-09T02:00:00.000Z',
      },
    ];
    const v2Payload = buildBackupPayload([makeSampleNote()], undefined, poinRows);
    expect(v2Payload.formatVersion).toBe(2);
    const parsedV2 = parseAndValidateBackupJson(JSON.stringify(v2Payload));
    expect(parsedV2.ok).toBe(true);
    if (parsedV2.ok) {
      expect(parsedV2.poin).toHaveLength(1);
      expect(parsedV2.poin[0].poin).toBe(5);
    }
  });
});
