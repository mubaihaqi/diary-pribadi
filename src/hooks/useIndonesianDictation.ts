import { useCallback, useEffect, useRef, useState } from 'react';
import {
  mapSpeechErrorToIndonesian,
  processDictationTranscript,
} from '../utils/dictationUtils';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseIndonesianDictationOptions {
  isOnline: boolean;
  disabled?: boolean;
  onFinalTranscript: (processedText: string) => void;
}

export interface UseIndonesianDictationResult {
  isSupported: boolean;
  isListening: boolean;
  interimText: string;
  errorMsg: string | null;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  clearError: () => void;
}

const RESTART_DELAY_MS = 250;
const MAX_RAPID_EMPTY_RESTARTS = 10;

/**
 * Hook dikte suara bahasa Indonesia (id-ID) berbasis Web Speech API.
 * Hanya mengubah ucapan menjadi teks tanpa merekam atau mengunggah file audio.
 */
export function useIndonesianDictation({
  isOnline,
  disabled = false,
  onFinalTranscript,
}: UseIndonesianDictationOptions): UseIndonesianDictationResult {
  const isSupported = getSpeechRecognitionConstructor() !== null;

  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const isOnlineRef = useRef(isOnline);
  const disabledRef = useRef(disabled);
  const onFinalTranscriptRef = useRef(onFinalTranscript);
  const rapidEmptyCountRef = useRef(0);

  isOnlineRef.current = isOnline;
  disabledRef.current = disabled;
  onFinalTranscriptRef.current = onFinalTranscript;

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    shouldKeepListeningRef.current = false;
    clearRestartTimer();
    rapidEmptyCountRef.current = 0;
    setInterimText('');
    setIsListening(false);

    const active = recognitionRef.current;
    recognitionRef.current = null;
    if (active) {
      try {
        active.stop();
      } catch {
        try {
          active.abort();
        } catch {
          // Abaikan jika sesi sudah berhenti
        }
      }
    }
  }, [clearRestartTimer]);

  const startSession = useCallback(() => {
    const SpeechCtor = getSpeechRecognitionConstructor();
    if (!SpeechCtor) {
      setErrorMsg(
        'Browser ini belum mendukung dikte suara Web Speech API. Gunakan Chrome terbaru di Android atau desktop.',
      );
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      return;
    }

    if (!isOnlineRef.current) {
      setErrorMsg(
        'Dikte suara membutuhkan koneksi internet. Aktifkan jaringan lalu ketuk ikon mikrofon lagi.',
      );
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      return;
    }

    if (disabledRef.current) {
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      return;
    }

    clearRestartTimer();

    // Hentikan instance lama jika masih tersisa sebelum membuat instance baru.
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Abaikan
      }
      recognitionRef.current = null;
    }

    const startedAt = Date.now();
    let hadResultInSession = false;

    const recognition = new SpeechCtor();
    recognition.lang = 'id-ID';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;

      hadResultInSession = true;
      rapidEmptyCountRef.current = 0;

      const finalSegments: string[] = [];
      const interimSegments: string[] = [];

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (!transcript.trim()) continue;

        if (result.isFinal) {
          finalSegments.push(transcript);
        } else {
          interimSegments.push(transcript);
        }
      }

      if (finalSegments.length > 0) {
        const combinedFinal = processDictationTranscript(finalSegments.join(' '));
        if (combinedFinal) {
          onFinalTranscriptRef.current(combinedFinal);
        }
      }

      const combinedInterim = processDictationTranscript(interimSegments.join(' '));
      setInterimText(combinedInterim);
    };

    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;

      const mapped = mapSpeechErrorToIndonesian(event.error);
      if (mapped.fatal) {
        shouldKeepListeningRef.current = false;
        setInterimText('');
        setIsListening(false);
        setErrorMsg(mapped.message);
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      setInterimText('');

      const canContinue =
        shouldKeepListeningRef.current &&
        isOnlineRef.current &&
        !disabledRef.current;

      if (!canContinue) {
        setIsListening(false);
        return;
      }

      const elapsedMs = Date.now() - startedAt;
      if (!hadResultInSession && elapsedMs < 400) {
        rapidEmptyCountRef.current += 1;
        if (rapidEmptyCountRef.current >= MAX_RAPID_EMPTY_RESTARTS) {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          setErrorMsg(
            'Dikte suara berhenti otomatis karena layanan suara tidak merespons. Ketuk ikon mikrofon untuk mencoba lagi.',
          );
          return;
        }
      } else {
        rapidEmptyCountRef.current = 0;
      }

      // Auto-reconnect saat jeda diam (Android Chrome sering menutup sesi setelah beberapa detik hening).
      clearRestartTimer();
      restartTimerRef.current = window.setTimeout(() => {
        if (shouldKeepListeningRef.current && isOnlineRef.current && !disabledRef.current) {
          startSession();
        } else {
          setIsListening(false);
        }
      }, RESTART_DELAY_MS);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setIsListening(true);
    } catch {
      shouldKeepListeningRef.current = false;
      recognitionRef.current = null;
      setIsListening(false);
      setErrorMsg(
        'Gagal memulai mikrofon untuk dikte suara. Pastikan tidak ada perekam lain yang aktif.',
      );
    }
  }, [clearRestartTimer]);

  const start = useCallback(() => {
    setErrorMsg(null);
    if (!isSupported) {
      setErrorMsg(
        'Browser ini belum mendukung dikte suara Web Speech API. Gunakan Chrome terbaru di Android atau desktop.',
      );
      return;
    }
    if (!isOnlineRef.current) {
      setErrorMsg(
        'Dikte suara dinonaktifkan saat offline. Sambungkan internet terlebih dahulu.',
      );
      return;
    }
    if (disabledRef.current) {
      return;
    }

    rapidEmptyCountRef.current = 0;
    shouldKeepListeningRef.current = true;
    startSession();
  }, [isSupported, startSession]);

  const toggle = useCallback(() => {
    if (shouldKeepListeningRef.current || isListening) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  const clearError = useCallback(() => {
    setErrorMsg(null);
  }, []);

  // Hentikan otomatis jika perangkat mendadak offline atau editor terkunci/keluar mode edit.
  useEffect(() => {
    if ((!isOnline || disabled) && (shouldKeepListeningRef.current || recognitionRef.current)) {
      const stoppedBecauseOffline = !isOnline;
      stop();
      if (stoppedBecauseOffline) {
        setErrorMsg(
          'Koneksi terputus — dikte suara dihentikan. Sambungkan internet untuk melanjutkan.',
        );
      }
    }
  }, [isOnline, disabled, stop]);

  // Bersihkan sesi mikrofon saat komponen unmount.
  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      clearRestartTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // Abaikan
        }
        recognitionRef.current = null;
      }
    };
  }, [clearRestartTimer]);

  return {
    isSupported,
    isListening,
    interimText,
    errorMsg,
    start,
    stop,
    toggle,
    clearError,
  };
}
