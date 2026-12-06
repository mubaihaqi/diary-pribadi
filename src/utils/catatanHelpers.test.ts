// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { CatatanRecord } from '../db/database';
import {
  createSearchExcerpt,
  evaluateNoteLength,
  extractPlainText,
  filterNotes,
  MAX_NOTE_TEXT_LENGTH,
  sanitizeCatatanHtml,
  splitHighlightSegments,
  WARN_NOTE_TEXT_LENGTH,
} from './catatanHelpers';

function makeSampleNote(overrides: Partial<CatatanRecord> = {}): CatatanRecord {
  return {
    id: 'n-1',
    tanggal: '2026-12-01',
    kategori: 'Tulis',
    judul: 'Catatan Pagi',
    kontenHtml: '<p>Menikmati kopi hangat sambil menulis rencana hari ini.</p>',
    teksPolos: 'Menikmati kopi hangat sambil menulis rencana hari ini.',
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

describe('Sanitasi HTML & ekstraksi teksPolos', () => {
  it('menghapus skrip berbahaya tetapi mempertahankan format teks, align, dan data-indent', () => {
    const dirty =
      '<p style="text-align: center; background: url(javascript:alert(1))" data-indent="2">Halo <strong>dunia</strong></p><script>alert(1)</script><p onclick="evil()">Kedua</p>';
    const clean = sanitizeCatatanHtml(dirty);

    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('background');
    expect(clean).toContain('text-align: center');
    expect(clean).toContain('data-indent="2"');
    expect(clean).toContain('<strong>dunia</strong>');

    const plain = extractPlainText(clean);
    expect(plain).toBe('Halo dunia\nKedua');
  });

  it('mempertahankan garis bawah, coret, sorotan, warna teks, dan ukuran font yang aman', () => {
    const rich =
      '<p><u>Garis</u> <s>Coret</s> <mark style="background-color: #f9ebad">Sorot</mark> <span style="color: #49b0ac; font-size: 20px; position: fixed">Berwarna</span></p>';
    const clean = sanitizeCatatanHtml(rich);

    expect(clean).toContain('<u>Garis</u>');
    expect(clean).toContain('<s>Coret</s>');
    expect(clean).toContain('<mark style="background-color: #f9ebad">Sorot</mark>');
    expect(clean).toContain('color: #49b0ac');
    expect(clean).toContain('font-size: 20px');
    expect(clean).not.toContain('position');
  });

  it('mempertahankan struktur checklist interaktif dan mengekstrak teks item secara bersih', () => {
    const checklistHtml =
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Belanja bulanan</p></li><li data-type="taskItem" data-checked="true"><p>Kerjain tugas</p></li></ul><div data-type="evil" data-checked="yes">Aman</div>';
    const clean = sanitizeCatatanHtml(checklistHtml);

    expect(clean).toContain('data-type="taskList"');
    expect(clean).toContain('data-type="taskItem"');
    expect(clean).toContain('data-checked="false"');
    expect(clean).toContain('data-checked="true"');
    expect(clean).not.toContain('data-type="evil"');
    expect(clean).not.toContain('data-checked="yes"');

    const plain = extractPlainText(clean);
    expect(plain).toBe('Belanja bulanan\nKerjain tugas\nAman');
  });

  it('memberi status aman, mendekati, dan melebihi batas 50.000 karakter', () => {
    expect(evaluateNoteLength('abc').status).toBe('aman');
    expect(evaluateNoteLength('a'.repeat(WARN_NOTE_TEXT_LENGTH)).status).toBe('mendekati');
    expect(evaluateNoteLength('a'.repeat(MAX_NOTE_TEXT_LENGTH + 1)).status).toBe('melebihi');
  });
});

describe('Pencarian offline & penyorotan kata', () => {
  const sampleNotes: CatatanRecord[] = [
    makeSampleNote({
      id: '1',
      tanggal: '2026-12-01',
      kategori: 'Makan',
      judul: 'Sarapan Bubur',
      teksPolos: 'Bubur ayam hangat di pinggir jalan.',
    }),
    makeSampleNote({
      id: '2',
      tanggal: '2026-12-03',
      kategori: 'Lihat',
      judul: 'Senja di Stasiun',
      teksPolos: 'Langit berwarna jingga lembut sore tadi.',
    }),
    makeSampleNote({
      id: '3',
      tanggal: '2026-12-05',
      kategori: 'Tulis',
      judul: 'Catatan Terhapus',
      teksPolos: 'Senja yang sama namun sudah di sampah.',
      isDeleted: true,
      deletedAt: '2026-12-05T10:00:00.000Z',
    }),
  ];

  it('menyaring berdasarkan kata kunci, kategori, rentang tanggal, dan mengabaikan sampah', () => {
    expect(filterNotes(sampleNotes, { query: 'senja' }).map((n) => n.id)).toEqual(['2']);
    expect(filterNotes(sampleNotes, { kategori: 'Makan' }).map((n) => n.id)).toEqual(['1']);
    expect(
      filterNotes(sampleNotes, { dateFrom: '2026-12-02', dateTo: '2026-12-04' }).map((n) => n.id)
    ).toEqual(['2']);
  });

  it('memecah segmen teks untuk penyorotan kata yang cocok tanpa case-sensitive', () => {
    const segs = splitHighlightSegments('Langit senja di atas stasiun', 'SENJA stasiun');
    const matched = segs.filter((s) => s.match).map((s) => s.text.toLowerCase());
    expect(matched).toEqual(['senja', 'stasiun']);
  });

  it('membuat cuplikan pencarian di sekitar kata yang cocok pada teks panjang', () => {
    const longText = `${'kata biasa '.repeat(25)}momen penting sekali${' kata lain'.repeat(10)}`;
    const excerpt = createSearchExcerpt(longText, 'penting', 80);
    expect(excerpt.toLowerCase()).toContain('penting');
    expect(excerpt.startsWith('…')).toBe(true);
  });
});
