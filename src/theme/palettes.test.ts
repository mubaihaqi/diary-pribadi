import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { buildCustomCss, buildCustomSeeds, type CustomPaletteTint } from './customPalette';

describe('palettes.css seed contrast', () => {
  it('memenuhi kontras >= 4,5:1 untuk text/bg, text/card, dan on-primary/primary pada semua seed palet', async () => {
    const fsModule = 'node:fs';
    const fs = (await import(/* @vite-ignore */ fsModule)) as {
      readFileSync: (file: URL, encoding: string) => string;
    };
    const css = fs.readFileSync(new URL('./palettes.css', import.meta.url), 'utf8');

    const seedBlockRegex =
      /html:root\[data-palette='([^']+)'\](?::not\(\[data-theme='dark'\]\)|\[data-theme='dark'\])\s*\{([^}]+)\}/g;

    const blocks: Array<{ selector: string; seeds: Record<string, string> }> = [];
    for (const match of css.matchAll(seedBlockRegex)) {
      const selector = match[0].split('{')[0].trim();
      const body = match[2];
      const seeds: Record<string, string> = {};
      for (const line of body.matchAll(/--(s-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
        seeds[line[1]] = line[2];
      }
      if (Object.keys(seeds).length > 0) {
        blocks.push({ selector, seeds });
      }
    }

    expect(blocks.length).toBe(22);

    for (const { selector, seeds } of blocks) {
      expect(Object.keys(seeds).length, selector).toBe(12);
      expect(contrastRatio(seeds['s-text'], seeds['s-bg']), `${selector} text/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(seeds['s-text'], seeds['s-card']), `${selector} text/card`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(seeds['s-text-2'], seeds['s-bg']), `${selector} text-2/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(seeds['s-text-2'], seeds['s-card']), `${selector} text-2/card`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(seeds['s-on-primary'], seeds['s-primary']), `${selector} on-primary/primary`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('buildCustomSeeds memenuhi kontras di seluruh 13 warna uji x 4 tint x terang/gelap', () => {
    const sampleColors = [
      '#FF0000', // merah murni
      '#FFFF00', // kuning murni
      '#001A66', // biru tua
      '#0000FF', // biru murni
      '#808080', // abu-abu
      '#FAFAFA', // hampir putih
      '#050505', // hampir hitam
      '#00FF00', // neon hijau
      '#7C3AED', // ungu
      '#6B3E26', // cokelat
      '#49B0AC', // teal
      '#FF00AA', // magenta
      '#FF8000', // oranye
    ];
    const tints: CustomPaletteTint[] = ['netral', 'hangat', 'dingin', 'ikut'];

    for (const color of sampleColors) {
      for (const tint of tints) {
        const result = buildCustomSeeds({
          primary: color,
          secondary: color,
          highlight: color,
          tint,
        });
        for (const mode of ['light', 'dark'] as const) {
          const s = result[mode];
          const label = `${color} ${tint} ${mode}`;
          expect(contrastRatio(s['--s-text'], s['--s-bg']), `${label} text/bg`).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(s['--s-text'], s['--s-card']), `${label} text/card`).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(s['--s-text-2'], s['--s-bg']), `${label} text-2/bg`).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(s['--s-text-2'], s['--s-card']), `${label} text-2/card`).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(s['--s-on-primary'], s['--s-primary']), `${label} on-primary/primary`).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(s['--s-primary'], s['--s-bg']), `${label} primary/bg`).toBeGreaterThanOrEqual(3);
        }
        const css = buildCustomCss(result);
        expect(css).toContain("html:root[data-palette='custom']:not([data-theme='dark'])");
        expect(css).toContain("html:root[data-palette='custom'][data-theme='dark']");
        expect(css.length).toBeLessThanOrEqual(4000);
      }
    }
  });
});
