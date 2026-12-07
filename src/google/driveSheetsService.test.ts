import { describe, expect, it } from 'vitest';
import { parseFont } from './driveSheetsService';

describe('parseFont', () => {
  it('mengembalikan id font yang valid apa adanya dan fallback ke Sans untuk nilai tak dikenal', () => {
    const validFonts = [
      'Sans',
      'Serif',
      'Script',
      'Rounded',
      'Typewriter',
      'Hand',
      'Lexend',
      'Book',
    ] as const;

    for (const font of validFonts) {
      expect(parseFont(font)).toBe(font);
    }

    expect(parseFont(undefined)).toBe('Sans');
    expect(parseFont('')).toBe('Sans');
    expect(parseFont('UnknownFont')).toBe('Sans');
  });
});
