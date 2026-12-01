import { describe, expect, it } from 'vitest';
import {
  calculateResizedDimensions,
  formatBytes,
  formatDurationSeconds,
  MAX_AUDIO_FILE_BYTES,
  MAX_IMAGE_SIDE_PX,
  sanitizeExtensionForMime,
  validateAudioFile,
} from './mediaUtils';

describe('Utilitas lampiran gambar & audio', () => {
  it('mengecilkan dimensi gambar secara proporsional dengan sisi terpanjang maksimal 1600px', () => {
    expect(calculateResizedDimensions(4000, 3000, MAX_IMAGE_SIDE_PX)).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(calculateResizedDimensions(2000, 4000, MAX_IMAGE_SIDE_PX)).toEqual({
      width: 800,
      height: 1600,
    });
    expect(calculateResizedDimensions(1200, 900, MAX_IMAGE_SIDE_PX)).toEqual({
      width: 1200,
      height: 900,
    });
  });

  it('memvalidasi batas ukuran dan tipe berkas audio', () => {
    expect(validateAudioFile({ size: 0, type: 'audio/mpeg', name: 'a.mp3' }).ok).toBe(false);
    expect(validateAudioFile({ size: 2_000_000, type: 'audio/mp4', name: 'suara.m4a' }).ok).toBe(
      true
    );
    expect(
      validateAudioFile({
        size: MAX_AUDIO_FILE_BYTES + 1,
        type: 'audio/webm',
        name: 'besar.webm',
      }).ok
    ).toBe(false);
    expect(validateAudioFile({ size: 1000, type: 'text/plain', name: 'catatan.txt' }).ok).toBe(
      false
    );
  });

  it('memformat durasi rekaman, ukuran berkas, dan ekstensi MIME dengan benar', () => {
    expect(formatDurationSeconds(0)).toBe('00:00');
    expect(formatDurationSeconds(65)).toBe('01:05');
    expect(formatDurationSeconds(300)).toBe('05:00');
    expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.5 MB');
    expect(sanitizeExtensionForMime('audio/webm;codecs=opus', 'webm')).toBe('webm');
    expect(sanitizeExtensionForMime('audio/mp4', 'webm')).toBe('m4a');
  });
});
