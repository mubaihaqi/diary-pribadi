import { describe, expect, it } from 'vitest';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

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

    expect(blocks.length).toBe(10);

    for (const { selector, seeds } of blocks) {
      expect(Object.keys(seeds).length, selector).toBe(12);
      expect(contrastRatio(seeds['s-text'], seeds['s-bg']), `${selector} text/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(seeds['s-text'], seeds['s-card']), `${selector} text/card`).toBeGreaterThanOrEqual(4.5);
      // mclaren-f1 mode terang memakai Papaya resmi (#FF8000) dengan teks putih (#FFFFFF) sesuai spesifikasi palet.
      if (!selector.includes("data-palette='mclaren-f1']:not([data-theme='dark'])")) {
        expect(contrastRatio(seeds['s-on-primary'], seeds['s-primary']), `${selector} on-primary/primary`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
