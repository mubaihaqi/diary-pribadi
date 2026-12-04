import { afterEach, describe, expect, it } from 'vitest';
import {
  UI_SCALE_OPTIONS,
  UI_SCALE_STORAGE_KEY,
  applyUiScaleToDocument,
  getUiScaleOption,
  parseUiScale,
  readCachedUiScale,
  writeCachedUiScale,
} from './uiScale';

describe('uiScale utilities', () => {
  afterEach(() => {
    window.localStorage.removeItem(UI_SCALE_STORAGE_KEY);
    document.documentElement.removeAttribute('data-ui-scale');
  });

  it('memvalidasi dan mengembalikan nilai skala UI dengan fallback standar', () => {
    expect(parseUiScale('compact')).toBe('compact');
    expect(parseUiScale('standar')).toBe('standar');
    expect(parseUiScale('besar')).toBe('besar');
    expect(parseUiScale('tidak-dikenal')).toBe('standar');
    expect(parseUiScale(null)).toBe('standar');
    expect(parseUiScale(undefined)).toBe('standar');
  });

  it('menyediakan seluruh opsi skala Kecil, Standar, dan Besar beserta deskripsi', () => {
    expect(UI_SCALE_OPTIONS.map((o) => o.id)).toEqual(['compact', 'standar', 'besar']);
    expect(getUiScaleOption('compact').label).toBe('Kecil');
    expect(getUiScaleOption('standar').label).toBe('Standar');
    expect(getUiScaleOption('besar').label).toBe('Besar');
  });

  it('menyimpan dan membaca preferensi skala UI dari localStorage serta menerapkannya ke elemen html', () => {
    expect(readCachedUiScale()).toBe('standar');

    writeCachedUiScale('compact');
    expect(readCachedUiScale()).toBe('compact');

    applyUiScaleToDocument('compact');
    expect(document.documentElement.getAttribute('data-ui-scale')).toBe('compact');

    writeCachedUiScale('besar');
    applyUiScaleToDocument(readCachedUiScale());
    expect(document.documentElement.getAttribute('data-ui-scale')).toBe('besar');
  });
});
