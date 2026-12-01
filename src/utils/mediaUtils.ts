export const MAX_IMAGE_SIDE_PX = 1600;
export const IMAGE_JPEG_QUALITY = 0.8;
export const MAX_AUDIO_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_RECORDING_SECONDS = 5 * 60; // 5 menit (300 detik)
export const MAX_IMAGE_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB sebelum kompresi

export function calculateResizedDimensions(
  width: number,
  height: number,
  maxSide: number = MAX_IMAGE_SIDE_PX
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function validateAudioFile(file: { size: number; type?: string; name?: string }): {
  ok: boolean;
  message?: string;
} {
  if (file.size <= 0) {
    return { ok: false, message: 'Berkas audio kosong.' };
  }
  if (file.size > MAX_AUDIO_FILE_BYTES) {
    return {
      ok: false,
      message: `Ukuran audio melebihi batas ${formatBytes(MAX_AUDIO_FILE_BYTES)} (berkas ini ${formatBytes(file.size)}).`,
    };
  }
  const mime = (file.type ?? '').toLowerCase();
  const name = (file.name ?? '').toLowerCase();
  const hasAudioExt = /\.(mp3|m4a|aac|wav|ogg|opus|webm|flac|3gp)$/i.test(name);
  if (mime && !mime.startsWith('audio/') && !hasAudioExt) {
    return { ok: false, message: 'Format berkas tidak dikenali sebagai audio.' };
  }
  return { ok: true };
}

export function pickSupportedRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? '';
}

export function sanitizeExtensionForMime(mimeType: string, fallbackExt: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  return fallbackExt;
}

export async function compressImageToJpeg(file: File): Promise<{
  blob: Blob;
  namaFile: string;
  mimeType: string;
  ukuran: number;
}> {
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 25 MB sebelum kompresi).');
  }

  // createImageBitmap secara otomatis menghormati orientasi EXIF pada browser modern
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

    const { width, height } = calculateResizedDimensions(sourceWidth, sourceHeight, MAX_IMAGE_SIDE_PX);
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

    const compressedBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Gagal mengompresi gambar ke JPEG.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        IMAGE_JPEG_QUALITY
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, '').trim() || `foto-${Date.now()}`;
    return {
      blob: compressedBlob,
      namaFile: `${baseName}.jpg`,
      mimeType: 'image/jpeg',
      ukuran: compressedBlob.size,
    };
  } finally {
    bitmap?.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
