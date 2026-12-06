import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  formatDurationSeconds,
  MAX_AUDIO_FILE_BYTES,
  MAX_RECORDING_SECONDS,
  pickSupportedRecorderMimeType,
  sanitizeExtensionForMime,
} from '../utils/mediaUtils';
import { MaterialIcon } from './MaterialIcon';

interface AudioRecorderModalProps {
  open: boolean;
  onClose: () => void;
  onAttachAudio: (payload: {
    blob: Blob;
    namaFile: string;
    mimeType: string;
    ukuran: number;
  }) => Promise<void>;
}

type RecorderPhase = 'ready' | 'recording' | 'paused' | 'preview';

const WAVE_BAR_COUNT = 28;
const IDLE_BARS = Array.from({ length: WAVE_BAR_COUNT }, (_, idx) =>
  18 + Math.round(Math.sin(idx * 0.55) * 8 + 8)
);

export function AudioRecorderModal({
  open,
  onClose,
  onAttachAudio,
}: AudioRecorderModalProps) {
  const [phase, setPhase] = useState<RecorderPhase>('ready');
  const [seconds, setSeconds] = useState(0);
  const [waveBars, setWaveBars] = useState<number[]>(IDLE_BARS);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState('audio/webm');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // State pemutar pratinjau
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [playbackSeconds, setPlaybackSeconds] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopWaveformMonitor = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    analyserRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  const stopStreamTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const resetAll = () => {
    stopTimer();
    stopWaveformMonitor();
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Abaikan jika sudah berhenti
      }
    }
    recorderRef.current = null;
    stopStreamTracks();
    chunksRef.current = [];
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setRecordedBlob(null);
    setSeconds(0);
    setWaveBars(IDLE_BARS);
    setIsPlayingPreview(false);
    setPlaybackSeconds(0);
    setPlaybackDuration(0);
    setErrorMsg(null);
    setPhase('ready');
    setIsSaving(false);
  };

  useEffect(() => {
    if (!open) {
      resetAll();
    }
    return () => {
      stopTimer();
      stopWaveformMonitor();
      stopStreamTracks();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const startWaveformMonitor = (stream: MediaStream) => {
    stopWaveformMonitor();
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const bars: number[] = [];
        for (let i = 0; i < WAVE_BAR_COUNT; i += 1) {
          const idx = Math.min(data.length - 1, Math.floor((i / WAVE_BAR_COUNT) * data.length));
          const val = data[idx] ?? 0;
          bars.push(Math.max(14, Math.min(92, Math.round((val / 255) * 78 + 14))));
        }
        setWaveBars(bars);
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Fallback ke bar statis halus bila AudioContext diblokir browser
    }
  };

  const startTimer = () => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setSeconds((prev) => {
        const next = prev + 1;
        if (next >= MAX_RECORDING_SECONDS) {
          stopTimer();
          if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            recorderRef.current.stop();
          }
          setErrorMsg('Durasi rekaman mencapai batas maksimal 5 menit dan dihentikan otomatis.');
        }
        return next;
      });
    }, 1000);
  };

  const handleStartRecording = async () => {
    setErrorMsg(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        'Perekam audio browser tidak didukung di perangkat ini. Kamu masih bisa memilih berkas audio dari perangkat.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      const activeMime = recorder.mimeType || mimeType || 'audio/webm';
      setRecordedMime(activeMime);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stopWaveformMonitor();
        stopStreamTracks();
        const blob = new Blob(chunksRef.current, { type: activeMime });
        chunksRef.current = [];

        if (blob.size <= 0) {
          setErrorMsg('Rekaman kosong. Silakan coba rekam ulang.');
          setPhase('ready');
          return;
        }
        if (blob.size > MAX_AUDIO_FILE_BYTES) {
          setErrorMsg('Ukuran rekaman melebihi batas 15 MB.');
          setPhase('ready');
          return;
        }

        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setPreviewUrl(url);
        setWaveBars(IDLE_BARS);
        setPhase('preview');
      };

      recorderRef.current = recorder;
      recorder.start(500);
      setSeconds(0);
      setPhase('recording');
      startTimer();
      startWaveformMonitor(stream);
    } catch (err) {
      stopStreamTracks();
      stopWaveformMonitor();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          'Izin mikrofon ditolak. Buka pengaturan situs di ikon gembok/izin browser lalu izinkan Mikrofon.'
        );
      } else {
        setErrorMsg('Tidak dapat mengakses mikrofon. Pastikan tidak sedang dipakai aplikasi lain.');
      }
    }
  };

  const handlePauseOrResume = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;

    if (phase === 'recording' && recorder.state === 'recording') {
      recorder.pause();
      stopTimer();
      setWaveBars((bars) => bars.map((v) => Math.max(14, Math.round(v * 0.45))));
      setPhase('paused');
    } else if (phase === 'paused' && recorder.state === 'paused') {
      recorder.resume();
      startTimer();
      setPhase('recording');
    }
  };

  const handleFinishRecording = () => {
    if (phase === 'preview') {
      void handleConfirmAttach();
      return;
    }
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    stopTimer();
    stopWaveformMonitor();
    recorder.stop();
  };

  const handleConfirmAttach = async () => {
    if (!recordedBlob || isSaving) return;
    setIsSaving(true);
    try {
      const ext = sanitizeExtensionForMime(recordedMime, 'webm');
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate()
      ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      await onAttachAudio({
        blob: recordedBlob,
        namaFile: `rekaman-${stamp}.${ext}`,
        mimeType: recordedMime,
        ukuran: recordedBlob.size,
      });
      resetAll();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan rekaman audio.');
      setIsSaving(false);
    }
  };

  const togglePreviewPlay = () => {
    const audio = audioElRef.current;
    if (!audio) return;
    if (isPlayingPreview) {
      audio.pause();
    } else {
      void audio.play().catch(() => {});
    }
  };

  const effectiveDuration = playbackDuration > 0 ? playbackDuration : Math.max(1, seconds);

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/40 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-recorder-title"
      data-testid="audio-recorder-modal"
    >
      <div className="animate-panel-pop w-full max-w-[348px] max-h-[90dvh] overflow-y-auto overscroll-contain rounded-[28px] bg-[var(--sketch-paper)] text-on-surface p-5 shadow-[var(--elevation-dialog)] space-y-5">
        {/* Durasi terpusat di atas & ikon tutup kanan */}
        <div className="relative flex items-center justify-center min-h-[36px]">
          <h2 id="audio-recorder-title" className="sr-only">
            Rekam Suara
          </h2>
          <div className="flex items-center gap-2">
            {phase === 'recording' && (
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-coral)] animate-pulse" aria-hidden="true" />
            )}
            <p className="text-[26px] leading-8 font-extrabold tabular-nums text-on-surface tracking-tight">
              {formatDurationSeconds(
                phase === 'preview' && isPlayingPreview ? Math.floor(playbackSeconds) : seconds
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              resetAll();
              onClose();
            }}
            aria-label="Tutup perekam suara"
            className="absolute right-0 w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-[var(--sketch-soft)] transition-colors"
          >
            <MaterialIcon name="close_fullscreen" className="text-[19px]" />
          </button>
        </div>

        {/* Kotak visual gelombang suara bersih dengan garis tengah */}
        <div className="relative h-28 rounded-2xl bg-[var(--sketch-soft)] px-3 overflow-hidden flex items-center justify-center">
          <div
            aria-hidden="true"
            className="w-full h-16 flex items-center justify-between gap-[3px]"
          >
            {waveBars.map((heightPct, idx) => (
              <span
                key={idx}
                style={{ height: `${heightPct}%` }}
                className={`flex-1 rounded-full transition-[height,background-color] duration-150 ${
                  phase === 'recording'
                    ? 'bg-[var(--accent-coral)]'
                    : phase === 'preview' && isPlayingPreview
                      ? 'bg-primary'
                      : 'bg-on-surface-variant/30'
                }`}
              />
            ))}
          </div>

          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-[var(--accent-coral)]/85 pointer-events-none"
          />
        </div>

        {/* Kontrol pemutaran ringkas saat pratinjau */}
        {phase === 'preview' && previewUrl && (
          <div className="rounded-2xl bg-[var(--sketch-soft)] px-3 py-2 flex items-center gap-2.5">
            <audio
              ref={audioElRef}
              src={previewUrl}
              className="hidden"
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setPlaybackDuration(dur);
              }}
              onTimeUpdate={(e) => setPlaybackSeconds(e.currentTarget.currentTime)}
              onPlay={() => setIsPlayingPreview(true)}
              onPause={() => setIsPlayingPreview(false)}
              onEnded={() => {
                setIsPlayingPreview(false);
                setPlaybackSeconds(0);
              }}
            />
            <button
              type="button"
              onClick={togglePreviewPlay}
              aria-label={isPlayingPreview ? 'Jeda pemutaran' : 'Putar rekaman'}
              data-testid="audio-preview-play-button"
              className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 m3-state"
            >
              <MaterialIcon name={isPlayingPreview ? 'pause' : 'play_arrow'} className="text-[20px]" />
            </button>
            <input
              type="range"
              min={0}
              max={effectiveDuration}
              step={0.1}
              value={Math.min(playbackSeconds, effectiveDuration)}
              onChange={(e) => {
                const nextTime = Number(e.target.value);
                if (audioElRef.current) audioElRef.current.currentTime = nextTime;
                setPlaybackSeconds(nextTime);
              }}
              aria-label="Posisi pemutaran rekaman"
              className="flex-1 accent-[var(--md-primary)] h-1.5 cursor-pointer"
            />
            <span className="text-[11px] font-bold text-on-surface-variant tabular-nums shrink-0">
              {formatDurationSeconds(Math.floor(effectiveDuration))}
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl bg-error-container text-on-error-container px-3.5 py-2.5 text-[12px] flex items-start gap-2"
          >
            <MaterialIcon name="error" className="text-[17px] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Baris bawah 3 tombol bulat + label proporsional: Batal · Rekam/Jeda/Ulang · Selesai */}
        <div className="grid grid-cols-3 items-center gap-2 pt-1">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              resetAll();
              onClose();
            }}
            data-testid="audio-recorder-cancel-button"
            className="flex flex-col items-center gap-1.5 group disabled:opacity-45"
          >
            <span className="w-12 h-12 rounded-full bg-error-container text-error flex items-center justify-center transition-transform group-active:scale-95">
              <MaterialIcon name="close" className="text-[22px]" />
            </span>
            <span className="text-[12px] font-bold text-on-surface-variant">Batal</span>
          </button>

          {phase === 'ready' && (
            <button
              type="button"
              onClick={() => void handleStartRecording()}
              aria-label="Mulai rekam suara"
              data-testid="audio-recorder-start-button"
              className="flex flex-col items-center gap-1.5 group"
            >
              <span className="w-16 h-16 rounded-full bg-primary text-on-primary shadow-[var(--elevation-fab)] flex items-center justify-center transition-transform group-active:scale-95">
                <MaterialIcon name="mic" className="text-[28px]" />
              </span>
              <span className="text-[12px] font-bold text-on-surface">Rekam</span>
            </button>
          )}

          {(phase === 'recording' || phase === 'paused') && (
            <button
              type="button"
              onClick={handlePauseOrResume}
              aria-label={phase === 'recording' ? 'Jeda rekaman' : 'Lanjutkan rekaman'}
              data-testid="audio-recorder-pause-button"
              className="flex flex-col items-center gap-1.5 group"
            >
              <span
                className={`w-16 h-16 rounded-full flex items-center justify-center transition-transform group-active:scale-95 ${
                  phase === 'recording'
                    ? 'bg-[var(--accent-coral)] text-white shadow-[var(--elevation-card)]'
                    : 'bg-primary text-on-primary shadow-[var(--elevation-fab)]'
                }`}
              >
                <MaterialIcon name={phase === 'recording' ? 'pause' : 'mic'} className="text-[28px]" />
              </span>
              <span className="text-[12px] font-bold text-on-surface">
                {phase === 'recording' ? 'Jeda' : 'Lanjut'}
              </span>
            </button>
          )}

          {phase === 'preview' && (
            <button
              type="button"
              disabled={isSaving}
              onClick={resetAll}
              aria-label="Rekam ulang"
              data-testid="audio-recorder-retry-button"
              className="flex flex-col items-center gap-1.5 group disabled:opacity-45"
            >
              <span className="w-16 h-16 rounded-full bg-[var(--sketch-soft)] text-on-surface flex items-center justify-center transition-transform group-active:scale-95">
                <MaterialIcon name="refresh" className="text-[26px]" />
              </span>
              <span className="text-[12px] font-bold text-on-surface">Ulang</span>
            </button>
          )}

          <button
            type="button"
            disabled={phase === 'ready' || isSaving}
            onClick={handleFinishRecording}
            data-testid={phase === 'preview' ? 'audio-recorder-finish-button' : 'audio-recorder-stop-button'}
            className="flex flex-col items-center gap-1.5 group disabled:opacity-40"
          >
            <span className="w-12 h-12 rounded-full bg-primary-container text-primary flex items-center justify-center transition-transform group-active:scale-95">
              <MaterialIcon name="check" className="text-[22px]" />
            </span>
            <span className="text-[12px] font-bold text-on-surface-variant">
              {isSaving ? 'Menyimpan…' : 'Selesai'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
