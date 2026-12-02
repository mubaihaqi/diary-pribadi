import { useEffect, useRef, useState } from 'react';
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

export function AudioRecorderModal({
  open,
  onClose,
  onAttachAudio,
}: AudioRecorderModalProps) {
  const [phase, setPhase] = useState<RecorderPhase>('ready');
  const [seconds, setSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState('audio/webm');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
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
      stopStreamTracks();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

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
        setPhase('preview');
      };

      recorderRef.current = recorder;
      recorder.start(500);
      setSeconds(0);
      setPhase('recording');
      startTimer();
    } catch (err) {
      stopStreamTracks();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          'Izin mikrofon ditolak. Buka pengaturan situs di ikon gembok/izin Chrome Android lalu izinkan Mikrofon.'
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
      setPhase('paused');
    } else if (phase === 'paused' && recorder.state === 'paused') {
      recorder.resume();
      startTimer();
      setPhase('recording');
    }
  };

  const handleStopRecording = () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    stopTimer();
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

  const progressPct = Math.min(100, Math.round((seconds / MAX_RECORDING_SECONDS) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end tablet:items-center justify-center p-0 tablet:p-6 bg-scrim/30 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-recorder-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl tablet:rounded-3xl bg-surface-container-lowest text-on-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] tablet:pb-6 shadow-[var(--elevation-dialog)] space-y-5">
        <div className="w-10 h-1 rounded-full bg-outline-variant mx-auto tablet:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <MaterialIcon name="mic" />
            </span>
            <div>
              <h2 id="audio-recorder-title" className="m3-title-large">
                Rekam Suara
              </h2>
              <p className="m3-body-medium text-on-surface-variant">
                Maksimal {formatDurationSeconds(MAX_RECORDING_SECONDS)} per rekaman
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              resetAll();
              onClose();
            }}
            aria-label="Tutup perekam suara"
            className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface-variant m3-state"
          >
            <MaterialIcon name="close" />
          </button>
        </div>

        {/* Timer & progress linear */}
        <div className="rounded-lg bg-surface-container p-4 text-center space-y-3">
          <p className="text-[32px] leading-[40px] font-medium tabular-nums text-on-surface">
            {formatDurationSeconds(seconds)}
          </p>
          <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="m3-label-medium text-on-surface-variant">
            {phase === 'ready'
              ? 'Ketuk Rekam untuk mulai merekam suara.'
              : phase === 'recording'
                ? 'Sedang merekam…'
                : phase === 'paused'
                  ? 'Rekaman dijeda.'
                  : 'Pratinjau siap. Putar untuk memeriksa sebelum dilampirkan.'}
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md bg-error-container text-on-error-container px-4 py-3 m3-body-medium flex items-start gap-2"
          >
            <MaterialIcon name="error" className="text-[18px] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {phase === 'preview' && previewUrl && (
          <div className="rounded-md bg-surface-container p-3">
            <audio controls src={previewUrl} className="w-full" />
          </div>
        )}

        {/* Tombol kontrol */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {phase === 'ready' && (
            <>
              <button
                type="button"
                onClick={() => {
                  resetAll();
                  onClose();
                }}
                className="h-12 px-4 rounded-full text-on-surface-variant m3-label-large m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleStartRecording()}
                className="h-12 px-6 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 m3-state"
              >
                <MaterialIcon name="mic" className="text-[20px]" />
                <span>Mulai rekam</span>
              </button>
            </>
          )}

          {(phase === 'recording' || phase === 'paused') && (
            <>
              <button
                type="button"
                onClick={() => {
                  resetAll();
                  onClose();
                }}
                className="h-12 px-4 rounded-full text-error m3-label-large m3-state"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handlePauseOrResume}
                className="h-12 px-5 rounded-full bg-secondary-container text-on-secondary-container m3-label-large inline-flex items-center gap-1.5 m3-state"
              >
                <MaterialIcon name={phase === 'recording' ? 'pause' : 'play_arrow'} />
                <span>{phase === 'recording' ? 'Jeda' : 'Lanjut'}</span>
              </button>
              <button
                type="button"
                onClick={handleStopRecording}
                className="h-12 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-1.5 m3-state"
              >
                <MaterialIcon name="stop" />
                <span>Selesai</span>
              </button>
            </>
          )}

          {phase === 'preview' && (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={resetAll}
                className="h-12 px-4 rounded-full text-on-surface-variant m3-label-large m3-state"
              >
                Rekam ulang
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleConfirmAttach()}
                className="h-12 px-6 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 m3-state disabled:opacity-50"
              >
                <MaterialIcon name="check" className="text-[20px]" />
                <span>{isSaving ? 'Menyimpan…' : 'Lampirkan'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
