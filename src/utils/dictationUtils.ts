export interface SpeechErrorInfo {
  message: string;
  fatal: boolean;
}

export interface DictationInsertionPlan {
  /** Spasi pembuka yang perlu disisipkan sebelum paragraf pertama. */
  leadingSpace: string;
  /** Baris/paragraf hasil olahan perintah suara (dipisah oleh "\n"). */
  paragraphs: string[];
  /** True jika teks hasil dikte hanya berisi tanda baca/spasi tanpa huruf awal. */
  startsWithPunctuation: boolean;
}

const PUNCTUATION_PREFIX_REGEX = /^[.,?!]/;

/**
 * Mengubah perintah tanda baca & baris baru berbahasa Indonesia pada teks hasil Web Speech API.
 * Perintah yang didukung:
 * - "titik" -> "."
 * - "koma" -> ","
 * - "tanda tanya" -> "?"
 * - "tanda seru" -> "!"
 * - "baris baru" / "paragraf baru" -> "\n"
 */
export function processDictationTranscript(raw: string): string {
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';

  let text = trimmed;

  // Perintah frasa multi-kata diproses lebih dulu agar tidak tertukar.
  text = text.replace(/\b(baris baru|paragraf baru)\b/gi, '\n');
  text = text.replace(/\btanda tanya\b/gi, '?');
  text = text.replace(/\btanda seru\b/gi, '!');
  text = text.replace(/\btitik\b/gi, '.');
  text = text.replace(/\bkoma\b/gi, ',');

  // Rapikan spasi di sekitar tanda baca dan newline, tetap pertahankan "\n".
  text = text.replace(/[ \t]+([.,?!])/g, '$1');
  text = text.replace(/([.,?!])(?=[ \t]*[^\s.,?!])/g, '$1 ');
  text = text.replace(/[ \t]*\n[ \t]*/g, '\n');
  text = text.replace(/[ \t]{2,}/g, ' ');

  return text.replace(/^[ \t]+|[ \t]+$/g, '');
}

/**
 * Menyusun rencana penyisipan teks dikte ke posisi kursor editor Tiptap
 * tanpa menimpa teks yang sudah ada serta menjaga jarak spasi & paragraf.
 */
export function prepareTiptapInsertion(
  textBeforeCursor: string,
  processedFinalText: string,
): DictationInsertionPlan | null {
  const cleaned = processedFinalText.replace(/^[ \t]+|[ \t]+$/g, '');
  if (!cleaned) {
    return null;
  }

  // Jika pengguna hanya mengucapkan "baris baru", split menghasilkan ['', ''] -> 1 pemisahan paragraf.
  const paragraphs = cleaned.split('\n').map((part) => part.trim());
  const firstSegment = paragraphs[0] ?? '';
  const startsWithPunctuation = PUNCTUATION_PREFIX_REGEX.test(firstSegment);

  const needsLeadingSpace =
    firstSegment.length > 0 &&
    !startsWithPunctuation &&
    textBeforeCursor.length > 0 &&
    !/[\s\n]$/.test(textBeforeCursor);

  return {
    leadingSpace: needsLeadingSpace ? ' ' : '',
    paragraphs,
    startsWithPunctuation,
  };
}

/**
 * Memetakan kode error Web Speech API ke pesan berbahasa Indonesia yang ramah pengguna.
 */
export function mapSpeechErrorToIndonesian(errorCode: string): SpeechErrorInfo {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        fatal: true,
        message:
          'Izin mikrofon ditolak. Di Chrome Android: ketuk ikon gembok/setelan di sebelah alamat situs → Izin → aktifkan Mikrofon, lalu muat ulang halaman.',
      };
    case 'audio-capture':
      return {
        fatal: true,
        message:
          'Mikrofon tidak ditemukan atau sedang digunakan aplikasi lain. Tutup aplikasi perekam lain lalu coba lagi.',
      };
    case 'network':
      return {
        fatal: true,
        message:
          'Layanan dikte suara membutuhkan koneksi internet stabil. Periksa jaringan Anda lalu ketuk ikon mikrofon lagi.',
      };
    case 'language-not-supported':
      return {
        fatal: true,
        message:
          'Pengenalan suara bahasa Indonesia (id-ID) belum tersedia di browser atau perangkat ini.',
      };
    case 'no-speech':
      return {
        fatal: false,
        message: '',
      };
    case 'aborted':
      return {
        fatal: false,
        message: '',
      };
    default:
      return {
        fatal: true,
        message: 'Dikte suara terhenti karena gangguan mikrofon atau layanan pengenalan suara.',
      };
  }
}
