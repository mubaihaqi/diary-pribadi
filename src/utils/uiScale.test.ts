import { afterEach, describe, expect, it, vi } from 'vitest';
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
    vi.unstubAllGlobals();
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
    const store = new Map<string, string>();
    const attrs = new Map<string, string>();

    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    });

    vi.stubGlobal('document', {
      documentElement: {
        setAttribute: (name: string, value: string) => {
          attrs.set(name, value);
        },
        getAttribute: (name: string) => attrs.get(name) ?? null,
      },
    });

    expect(readCachedUiScale()).toBe('standar');

    writeCachedUiScale('compact');
    expect(store.get(UI_SCALE_STORAGE_KEY)).toBe('compact');
    expect(readCachedUiScale()).toBe('compact');

    applyUiScaleToDocument('compact');
    expect(attrs.get('data-ui-scale')).toBe('compact');

    writeCachedUiScale('besar');
    applyUiScaleToDocument(readCachedUiScale());
    expect(attrs.get('data-ui-scale')).toBe('besar');
  });
});
