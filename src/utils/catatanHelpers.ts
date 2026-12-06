import DOMPurify from 'dompurify';
import type { CatatanRecord } from '../db/database';
import type { FilterKategori } from '../stores/useAppStore';

export const MAX_NOTE_TEXT_LENGTH = 50_000;
export const WARN_NOTE_TEXT_LENGTH = 45_000;

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'mark',
  'ul',
  'ol',
  'li',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'span',
];

const ALLOWED_ATTR = ['style', 'data-indent', 'data-type', 'data-checked'];

const SAFE_COLOR_RE =
  /^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;

function sanitizeSafeInlineStyle(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!val) continue;

    if (prop === 'text-align' && /^(left|center|right|justify)$/i.test(val)) {
      safeParts.push(`text-align: ${val.toLowerCase()}`);
    } else if ((prop === 'color' || prop === 'background-color') && SAFE_COLOR_RE.test(val)) {
      safeParts.push(`${prop}: ${val}`);
    } else if (prop === 'font-size') {
      const sizeMatch = val.match(/^(\d+(?:\.\d+)?)px$/i);
      if (sizeMatch) {
        const num = Number.parseFloat(sizeMatch[1]);
        if (Number.isFinite(num) && num >= 12 && num <= 28) {
          safeParts.push(`font-size: ${num}px`);
        }
      }
    }
  }
  return safeParts.join('; ');
}

let purifyHookInstalled = false;

function ensurePurifyHook(): void {
  if (purifyHookInstalled || typeof DOMPurify.addHook !== 'function') return;
  purifyHookInstalled = true;

  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (data.attrName === 'style') {
      data.attrValue = sanitizeSafeInlineStyle(data.attrValue);
      if (!data.attrValue) {
        data.keepAttr = false;
      }
    } else if (data.attrName === 'data-indent') {
      const num = Number.parseInt(data.attrValue, 10);
      if (!Number.isFinite(num) || num < 1 || num > 6) {
        data.keepAttr = false;
      } else {
        data.attrValue = String(num);
      }
    } else if (data.attrName === 'data-type') {
      if (data.attrValue !== 'taskList' && data.attrValue !== 'taskItem') {
        data.keepAttr = false;
      }
    } else if (data.attrName === 'data-checked') {
      if (data.attrValue !== 'true' && data.attrValue !== 'false') {
        data.keepAttr = false;
      }
    }
  });
}

export function sanitizeCatatanHtml(rawHtml: string): string {
  if (!rawHtml.trim()) return '';
  ensurePurifyHook();
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    KEEP_CONTENT: true,
  });
}

export function extractPlainText(html: string): string {
  const clean = sanitizeCatatanHtml(html);
  if (!clean) return '';

  const withBreaks = clean
    .replace(/<\/p>\s*<\/li>/gi, '</li>')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|blockquote|h1|h2|h3)>/gi, '\n');

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
    const raw = doc.body.textContent ?? '';
    return raw
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  return withBreaks
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface LengthStatus {
  length: number;
  status: 'aman' | 'mendekati' | 'melebihi';
  message: string | null;
}

export function evaluateNoteLength(teksPolos: string): LengthStatus {
  const length = teksPolos.length;
  if (length > MAX_NOTE_TEXT_LENGTH) {
    return {
      length,
      status: 'melebihi',
      message: `Panjang teks melebihi batas ${MAX_NOTE_TEXT_LENGTH.toLocaleString('id-ID')} karakter (${length.toLocaleString('id-ID')}). Sebaiknya pecah menjadi catatan baru agar tetap aman saat sinkronisasi.`,
    };
  }
  if (length >= WARN_NOTE_TEXT_LENGTH) {
    return {
      length,
      status: 'mendekati',
      message: `Mendekati batas panjang catatan (${length.toLocaleString('id-ID')} / ${MAX_NOTE_TEXT_LENGTH.toLocaleString('id-ID')} karakter).`,
    };
  }
  return { length, status: 'aman', message: null };
}

export function normalizeSearchTokens(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

export interface SearchFilterOptions {
  query?: string;
  kategori?: FilterKategori;
  dateFrom?: string;
  dateTo?: string;
}

export function filterNotes(
  notes: readonly CatatanRecord[],
  options: SearchFilterOptions
): CatatanRecord[] {
  const tokens = normalizeSearchTokens(options.query ?? '');
  const kategori = options.kategori ?? 'Semua';
  const dateFrom = options.dateFrom?.trim() || '';
  const dateTo = options.dateTo?.trim() || '';

  return notes.filter((note) => {
    if (note.isDeleted) return false;
    if (kategori !== 'Semua' && note.kategori !== kategori) return false;
    if (dateFrom && note.tanggal < dateFrom) return false;
    if (dateTo && note.tanggal > dateTo) return false;

    if (tokens.length > 0) {
      const haystack = `${note.judul} ${note.teksPolos} ${note.kategori}`.toLowerCase();
      for (const token of tokens) {
        if (!haystack.includes(token)) return false;
      }
    }
    return true;
  });
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export function splitHighlightSegments(text: string, query: string): HighlightSegment[] {
  if (!text) return [];
  const tokens = Array.from(new Set(normalizeSearchTokens(query))).sort(
    (a, b) => b.length - a.length
  );
  if (tokens.length === 0) {
    return [{ text, match: false }];
  }

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  const tokenSet = new Set(tokens);

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      match: tokenSet.has(part.toLowerCase()),
    }));
}

export function createSearchExcerpt(
  teksPolos: string,
  query: string,
  maxLength: number = 160
): string {
  const flat = teksPolos.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  if (flat.length <= maxLength) return flat;

  const tokens = normalizeSearchTokens(query);
  let firstMatchIdx = -1;
  const lower = flat.toLowerCase();
  for (const token of tokens) {
    const idx = lower.indexOf(token);
    if (idx !== -1 && (firstMatchIdx === -1 || idx < firstMatchIdx)) {
      firstMatchIdx = idx;
    }
  }

  if (firstMatchIdx === -1 || firstMatchIdx < maxLength * 0.5) {
    return `${flat.slice(0, maxLength).trimEnd()}…`;
  }

  const start = Math.max(0, firstMatchIdx - Math.floor(maxLength * 0.35));
  const slice = flat.slice(start, start + maxLength).trim();
  const prefix = start > 0 ? '…' : '';
  const suffix = start + maxLength < flat.length ? '…' : '';
  return `${prefix}${slice}${suffix}`;
}
