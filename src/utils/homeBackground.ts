import { calculateResizedDimensions, MAX_IMAGE_INPUT_BYTES } from './mediaUtils';

export const HOME_BG_MAX_DIM = 90;
export const HOME_BG_MAX_BLUR = 24;
export const PROFIL_BG_BLUR_PX = 8;

export interface HomeBackgroundSettings {
  dimPercent: number;
  blurPx: number;
  matte: boolean;
  grooved: boolean;
}

export interface HomeBackgroundState extends HomeBackgroundSettings {
  imageDataUrl: string | null;
}

export const DEFAULT_HOME_BACKGROUND_SETTINGS: HomeBackgroundSettings = {
  dimPercent: 25,
  blurPx: 0,
  matte: false,
  grooved: false,
};

export const DEFAULT_HOME_BACKGROUND: HomeBackgroundState = {
  imageDataUrl: null,
  ...DEFAULT_HOME_BACKGROUND_SETTINGS,
};

const VALID_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_DATA_URL_LENGTH = 8 * 1024 * 1024;
const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function normalizeHomeBackgroundSettings(
  raw: Partial<HomeBackgroundSettings> | null | undefined,
): HomeBackgroundSettings {
  return {
    dimPercent: clampInt(
      raw?.dimPercent,
      0,
      HOME_BG_MAX_DIM,
      DEFAULT_HOME_BACKGROUND_SETTINGS.dimPercent,
    ),
    blurPx: clampInt(raw?.blurPx, 0, HOME_BG_MAX_BLUR, DEFAULT_HOME_BACKGROUND_SETTINGS.blurPx),
    matte: raw?.matte === true,
    grooved: raw?.grooved === true,
  };
}

export function parseHomeBackgroundSettings(rawJson: string | null | undefined): HomeBackgroundSettings {
  if (!rawJson) return { ...DEFAULT_HOME_BACKGROUND_SETTINGS };
  try {
    const parsed = JSON.parse(rawJson) as Partial<HomeBackgroundSettings> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_HOME_BACKGROUND_SETTINGS };
    }
    return normalizeHomeBackgroundSettings(parsed);
  } catch {
    return { ...DEFAULT_HOME_BACKGROUND_SETTINGS };
  }
}

export function isValidBackgroundDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_DATA_URL_LENGTH &&
    VALID_DATA_URL_RE.test(value)
  );
}

/**
 * Memvalidasi, mengubah ukuran (maks 1600px), dan men-encode ulang gambar ke JPEG
 * lewat canvas agar metadata EXIF/script terbuang dan ukuran tetap aman disimpan lokal.
 */
export async function processBackgroundImageFile(file: File): Promise<string> {
  if (file.size <= 0) {
    throw new Error('Berkas gambar kosong.');
  }
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 25 MB).');
  }

  const mime = (file.type ?? '').toLowerCase();
  const name = (file.name ?? '').toLowerCase();
  if (mime === 'image/svg+xml' || name.endsWith('.svg')) {
    throw new Error('Format SVG tidak didukung untuk latar foto.');
  }
  const hasImageMime = mime.startsWith('image/');
  const hasImageExt = ALLOWED_IMAGE_EXT_RE.test(name);
  if (mime && !hasImageMime && !hasImageExt) {
    throw new Error('Pilih berkas gambar yang valid (JPG, PNG, atau WebP).');
  }
  if (!mime && !hasImageExt) {
    throw new Error('Format berkas tidak dikenali sebagai gambar.');
  }

  let bitmap: ImageBitmap | null = null;
  let fallbackImg: HTMLImageElement | null = null;
  let objectUrl: string | null = null;

  try {
    let sourceWidth = 0;
    let sourceHeight = 0;

    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
    } else {
      objectUrl = URL.createObjectURL(file);
      fallbackImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Gambar tidak dapat dibaca oleh browser.'));
        img.src = objectUrl!;
      });
      sourceWidth = fallbackImg.naturalWidth || fallbackImg.width;
      sourceHeight = fallbackImg.naturalHeight || fallbackImg.height;
    }

    if (sourceWidth <= 0 || sourceHeight <= 0) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const { width, height } = calculateResizedDimensions(sourceWidth, sourceHeight);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Kanvas browser tidak tersedia untuk memproses gambar.');
    }

    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, width, height);
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, 0, 0, width, height);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    if (!isValidBackgroundDataUrl(dataUrl)) {
      throw new Error('Gagal memproses gambar latar.');
    }
    return dataUrl;
  } finally {
    bitmap?.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
