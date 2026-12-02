import { describe, expect, it } from 'vitest';
import {
  mapSpeechErrorToIndonesian,
  prepareTiptapInsertion,
  processDictationTranscript,
} from './dictationUtils';

describe('processDictationTranscript', () => {
  it('mengonversi perintah tanda baca bahasa Indonesia dengan spasi rapi', () => {
    expect(processDictationTranscript('hari ini cerah sekali titik')).toBe(
      'hari ini cerah sekali.',
    );
    expect(processDictationTranscript('pagi ini koma aku minum teh titik')).toBe(
      'pagi ini, aku minum teh.',
    );
    expect(processDictationTranscript('apa kabar hari ini tanda tanya')).toBe(
      'apa kabar hari ini?',
    );
    expect(processDictationTranscript('luar biasa tanda seru')).toBe('luar biasa!');
  });

  it('mengonversi baris baru dan paragraf baru menjadi newline', () => {
    expect(
      processDictationTranscript('catatan pertama titik baris baru catatan kedua'),
    ).toBe('catatan pertama.\ncatatan kedua');

    expect(
      processDictationTranscript('awal cerita paragraf baru kelanjutan cerita'),
    ).toBe('awal cerita\nkelanjutan cerita');

    expect(processDictationTranscript('baris baru')).toBe('\n');
  });

  it('menangani input kosong atau hanya spasi', () => {
    expect(processDictationTranscript('   ')).toBe('');
  });
});

describe('prepareTiptapInsertion', () => {
  it('menambahkan spasi pembuka jika teks sebelum kursor tidak diakhiri spasi', () => {
    expect(prepareTiptapInsertion('Halo dunia', 'hari ini cerah.')).toEqual({
      leadingSpace: ' ',
      paragraphs: ['hari ini cerah.'],
      startsWithPunctuation: false,
    });
  });

  it('tidak menambahkan spasi pembuka jika diawali tanda baca atau sudah ada spasi', () => {
    expect(prepareTiptapInsertion('Halo dunia', ', semoga sehat.')).toEqual({
      leadingSpace: '',
      paragraphs: [', semoga sehat.'],
      startsWithPunctuation: true,
    });

    expect(prepareTiptapInsertion('Halo dunia ', 'selamat pagi')).toEqual({
      leadingSpace: '',
      paragraphs: ['selamat pagi'],
      startsWithPunctuation: false,
    });
  });

  it('memecah newline menjadi beberapa paragraf', () => {
    expect(prepareTiptapInsertion('', 'Baris satu.\nBaris dua')).toEqual({
      leadingSpace: '',
      paragraphs: ['Baris satu.', 'Baris dua'],
      startsWithPunctuation: false,
    });
  });
});

describe('mapSpeechErrorToIndonesian', () => {
  it('menandai izin mikrofon ditolak sebagai fatal dengan panduan Chrome Android', () => {
    const info = mapSpeechErrorToIndonesian('not-allowed');
    expect(info.fatal).toBe(true);
    expect(info.message).toContain('Chrome Android');
    expect(info.message).toContain('Mikrofon');
  });

  it('mengabaikan no-speech dan aborted sebagai non-fatal', () => {
    expect(mapSpeechErrorToIndonesian('no-speech')).toEqual({
      fatal: false,
      message: '',
    });
    expect(mapSpeechErrorToIndonesian('aborted')).toEqual({
      fatal: false,
      message: '',
    });
  });
});
