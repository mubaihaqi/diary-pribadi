import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { MediaRecord } from '../db/database';
import {
  addLocalMedia,
  listMediaForCatatan,
  softDeleteLocalMedia,
} from '../db/mediaRepo';
import { useAppStore } from '../stores/useAppStore';
import {
  compressImageToJpeg,
  formatBytes,
  validateAudioFile,
} from '../utils/mediaUtils';
import { AudioRecorderModal } from './AudioRecorderModal';
import { MaterialIcon } from './MaterialIcon';

interface AttachmentSectionProps {
  catatanId: string;
  mode: 'lihat' | 'edit';
  onLampiranIdsChange: (nextIds: string[]) => Promise<void>;
  disableAudioRecorder?: boolean;
  onRecorderOpenChange?: (open: boolean) => void;
}

export function AttachmentSection({
  catatanId,
  mode,
  onLampiranIdsChange,
  disableAudioRecorder = false,
  onRecorderOpenChange,
}: AttachmentSectionProps) {
  const mediaVersion = useAppStore((s) => s.mediaVersion);
  const mediaUploadProgress = useAppStore((s) => s.mediaUploadProgress);
  const googleConnected = useAppStore((s) => s.googleConnected);
  const isOnline = useAppStore((s) => s.isOnline);
  const notifyMediaChanged = useAppStore((s) => s.notifyMediaChanged);
  const downloadMediaBlobFromDrive = useAppStore((s) => s.downloadMediaBlobFromDrive);
  const refreshGoogleSessionAndSync = useAppStore((s) => s.refreshGoogleSessionAndSync);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [mediaList, setMediaList] = useState<MediaRecord[]>([]);
  const [objectUrls, setObjectUrls] = useState<Record<string, string>>({});
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);

  const updateRecorderOpen = (nextOpen: boolean) => {
    setRecorderOpen(nextOpen);
    onRecorderOpenChange?.(nextOpen);
  };

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const attemptedDownloadRef = useRef<Set<string>>(new Set());

  const loadLocalMedia = async () => {
    const items = await listMediaForCatatan(catatanId);
    setMediaList(items);
  };

  useEffect(() => {
    void loadLocalMedia();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catatanId, mediaVersion]);

  // Buat dan bersihkan Object URL untuk setiap blob yang tersedia lokal
  useEffect(() => {
    const nextUrls: Record<string, string> = {};
    for (const item of mediaList) {
      if (item.blob) {
        nextUrls[item.id] = URL.createObjectURL(item.blob);
      }
    }
    setObjectUrls(nextUrls);

    return () => {
      Object.values(nextUrls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [mediaList]);

  // Otomatis unduh blob dari Drive jika membuka catatan dari perangkat kedua
  useEffect(() => {
    if (!isOnline || !googleConnected) return;

    const missingBlobs = mediaList.filter(
      (item) => !item.blob && item.driveFileId && !attemptedDownloadRef.current.has(item.id)
    );
    if (missingBlobs.length === 0) return;

    missingBlobs.forEach((item) => {
      attemptedDownloadRef.current.add(item.id);
      setDownloadingIds((prev) => ({ ...prev, [item.id]: true }));
      void downloadMediaBlobFromDrive(item.id, item.driveFileId!).finally(() => {
        setDownloadingIds((prev) => {
          const copy = { ...prev };
          delete copy[item.id];
          return copy;
        });
      });
    });
  }, [mediaList, isOnline, googleConnected, downloadMediaBlobFromDrive]);

  const syncLampiranIdsAfterMutation = async () => {
    const updatedList = await listMediaForCatatan(catatanId);
    setMediaList(updatedList);
    await onLampiranIdsChange(updatedList.map((m) => m.id));
    await notifyMediaChanged();
  };

  const handleImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    let addedCount = 0;

    try {
      for (const file of Array.from(files)) {
        const compressed = await compressImageToJpeg(file);
        await addLocalMedia({
          catatanId,
          tipe: 'foto',
          namaFile: compressed.namaFile,
          mimeType: compressed.mimeType,
          ukuran: compressed.ukuran,
          blob: compressed.blob,
        });
        addedCount += 1;
      }
      if (addedCount > 0) {
        await syncLampiranIdsAfterMutation();
        showSnackbar(`${addedCount} foto ditambahkan ke catatan.`);
      }
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : 'Gagal memproses gambar yang dipilih.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAudioFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const check = validateAudioFile(file);
    if (!check.ok) {
      showSnackbar(check.message ?? 'Berkas audio tidak valid.');
      return;
    }

    setIsProcessing(true);
    try {
      await addLocalMedia({
        catatanId,
        tipe: 'audio',
        namaFile: file.name || `audio-${Date.now()}`,
        mimeType: file.type || 'audio/mpeg',
        ukuran: file.size,
        blob: file,
      });
      await syncLampiranIdsAfterMutation();
      showSnackbar('Berkas audio ditambahkan ke catatan.');
    } catch {
      showSnackbar('Gagal menyimpan berkas audio ke penyimpanan lokal.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemoveMedia = async (mediaId: string) => {
    await softDeleteLocalMedia(mediaId);
    await syncLampiranIdsAfterMutation();
    showSnackbar('Lampiran dihapus dari catatan.');
  };

  const handleManualDownload = async (item: MediaRecord) => {
    if (!item.driveFileId) return;
    setDownloadingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      let blob = await downloadMediaBlobFromDrive(item.id, item.driveFileId);
      if (!blob && googleConnected && isOnline) {
        await refreshGoogleSessionAndSync();
        blob = await downloadMediaBlobFromDrive(item.id, item.driveFileId);
      }
      if (!blob) {
        showSnackbar('Gagal memuat lampiran. Periksa koneksi internet atau sesi Google.');
      }
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Gagal memuat lampiran dari Drive.');
    } finally {
      setDownloadingIds((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
  };

  const photos = mediaList.filter((m) => m.tipe === 'foto');
  const audios = mediaList.filter((m) => m.tipe === 'audio');

  if (mode === 'lihat' && mediaList.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Lampiran catatan"
      className="pt-2 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="m3-title-small text-on-surface-variant flex items-center gap-2">
          <MaterialIcon name="attach_file" className="text-[18px]" />
          <span>
            Lampiran {mediaList.length > 0 ? `(${mediaList.length})` : ''}
          </span>
        </h3>

        {isProcessing && (
          <span className="m3-label-medium text-primary inline-flex items-center gap-1.5">
            <MaterialIcon name="sync" className="text-[16px] animate-spin" />
            <span>Memproses…</span>
          </span>
        )}
      </div>

      {/* Tombol tambah lampiran (khusus Mode Edit) — 1 baris ikon saja */}
      {mode === 'edit' && (
        <div
          role="group"
          aria-label="Tambah lampiran catatan"
          className="flex items-center justify-around gap-2"
        >
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleImageFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              void handleImageFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              void handleAudioFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => galleryInputRef.current?.click()}
            aria-label="Pilih foto dari Galeri"
            title="Galeri"
            data-testid="attachment-gallery-button"
            className="w-11 h-11 rounded-full bg-[var(--sketch-soft)] text-on-surface flex items-center justify-center shrink-0 hover:bg-primary-container/60 m3-state disabled:opacity-45"
          >
            <MaterialIcon name="photo_library" className="text-[20px] text-cat-lihat" />
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => cameraInputRef.current?.click()}
            aria-label="Ambil foto dengan Kamera"
            title="Kamera"
            data-testid="attachment-camera-button"
            className="w-11 h-11 rounded-full bg-[var(--sketch-soft)] text-on-surface flex items-center justify-center shrink-0 hover:bg-primary-container/60 m3-state disabled:opacity-45"
          >
            <MaterialIcon name="photo_camera" className="text-[20px] text-cat-tulis" />
          </button>

          <button
            type="button"
            disabled={isProcessing || disableAudioRecorder}
            onClick={() => updateRecorderOpen(true)}
            aria-label={
              disableAudioRecorder
                ? 'Hentikan dikte suara terlebih dahulu untuk merekam lampiran audio'
                : 'Rekam suara'
            }
            title={
              disableAudioRecorder
                ? 'Hentikan dikte suara terlebih dahulu untuk merekam lampiran audio'
                : 'Rekam suara'
            }
            data-testid="attachment-record-audio-button"
            className="w-11 h-11 rounded-full bg-[var(--sketch-soft)] text-on-surface flex items-center justify-center shrink-0 hover:bg-primary-container/60 m3-state disabled:opacity-45"
          >
            <MaterialIcon name="mic" className="text-[20px] text-cat-dengar" />
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => audioInputRef.current?.click()}
            aria-label="Pilih berkas audio"
            title="File audio"
            data-testid="attachment-file-audio-button"
            className="w-11 h-11 rounded-full bg-[var(--sketch-soft)] text-on-surface flex items-center justify-center shrink-0 hover:bg-primary-container/60 m3-state disabled:opacity-45"
          >
            <MaterialIcon name="audio_file" className="text-[20px] text-cat-makan" />
          </button>
        </div>
      )}

      {/* Galeri Foto */}
      {photos.length > 0 && (
        <div className="grid grid-cols-2 tablet:grid-cols-3 gap-3">
          {photos.map((photo) => {
            const url = objectUrls[photo.id];
            const progress = mediaUploadProgress[photo.id];
            const isDownloading = Boolean(downloadingIds[photo.id]);

            return (
              <div
                key={photo.id}
                className="relative rounded-2xl bg-surface-container overflow-hidden aspect-[4/3] flex flex-col justify-center"
              >
                {url ? (
                  <button
                    type="button"
                    onClick={() => setLightboxImage({ url, name: photo.namaFile })}
                    className="w-full h-full block focus:outline-none"
                    aria-label={`Lihat foto ${photo.namaFile}`}
                  >
                    <img
                      src={url}
                      alt={photo.namaFile}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : (
                  <div className="p-3 flex flex-col items-center justify-center text-center gap-2 h-full">
                    <MaterialIcon
                      name={isDownloading ? 'sync' : 'image'}
                      className={`text-[28px] text-on-surface-variant ${
                        isDownloading ? 'animate-spin' : ''
                      }`}
                    />
                    <span className="m3-label-medium text-on-surface-variant line-clamp-1">
                      {isDownloading ? 'Mengunduh…' : photo.namaFile}
                    </span>
                    {!isDownloading && photo.driveFileId && (
                      <button
                        type="button"
                        onClick={() => void handleManualDownload(photo)}
                        className="h-9 px-3 rounded-full bg-secondary-container text-on-secondary-container m3-label-medium m3-state"
                      >
                        Muat foto
                      </button>
                    )}
                  </div>
                )}

                {/* Badge status / progress */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-2.5 py-1.5 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="m3-label-medium text-white truncate">
                    {formatBytes(photo.ukuran)}
                  </span>
                  <MaterialIcon
                    name={
                      photo.statusUnggah === 'tersinkron'
                        ? 'cloud_done'
                        : photo.statusUnggah === 'mengunggah'
                          ? 'cloud_upload'
                          : 'schedule'
                    }
                    className={`text-[16px] ${
                      photo.statusUnggah === 'tersinkron' ? 'text-ok' : 'text-warn'
                    }`}
                  />
                </div>

                {typeof progress === 'number' && progress < 100 && (
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-surface-container-highest">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}

                {mode === 'edit' && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveMedia(photo.id)}
                    aria-label={`Hapus foto ${photo.namaFile}`}
                    className="absolute top-1.5 right-1.5 w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center m3-state"
                  >
                    <MaterialIcon name="close" className="text-[18px]" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pemutar Audio */}
      {audios.length > 0 && (
        <div className="space-y-2.5">
          {audios.map((audio) => {
            const url = objectUrls[audio.id];
            const progress = mediaUploadProgress[audio.id];
            const isDownloading = Boolean(downloadingIds[audio.id]);

            return (
              <div
                key={audio.id}
                className="rounded-2xl bg-surface-container p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                      <MaterialIcon name="graphic_eq" className="text-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="m3-title-small text-on-surface truncate">{audio.namaFile}</p>
                      <p className="m3-label-medium text-on-surface-variant flex items-center gap-1.5">
                        <span>{formatBytes(audio.ukuran)}</span>
                        <span>·</span>
                        <span
                          className={
                            audio.statusUnggah === 'tersinkron' ? 'text-ok' : 'text-warn'
                          }
                        >
                          {audio.statusUnggah === 'tersinkron'
                            ? 'Tersinkron Drive'
                            : audio.statusUnggah === 'mengunggah'
                              ? 'Mengunggah…'
                              : 'Menunggu sinkron'}
                        </span>
                      </p>
                    </div>
                  </div>

                  {mode === 'edit' && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveMedia(audio.id)}
                      aria-label={`Hapus audio ${audio.namaFile}`}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-error shrink-0 m3-state"
                    >
                      <MaterialIcon name="delete_outline" className="text-[20px]" />
                    </button>
                  )}
                </div>

                {typeof progress === 'number' && progress < 100 && (
                  <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}

                {url ? (
                  <audio controls src={url} className="w-full h-10" />
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-sm bg-surface-container p-2.5">
                    <span className="m3-body-medium text-on-surface-variant">
                      {isDownloading
                        ? 'Mengunduh audio dari Google Drive…'
                        : 'Audio tersimpan di Drive dan siap dimuat.'}
                    </span>
                    {!isDownloading && audio.driveFileId && (
                      <button
                        type="button"
                        onClick={() => void handleManualDownload(audio)}
                        className="h-9 px-3.5 rounded-full bg-secondary-container text-on-secondary-container m3-label-medium shrink-0 m3-state"
                      >
                        Muat audio
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal perekam suara */}
      <AudioRecorderModal
        open={recorderOpen}
        onClose={() => updateRecorderOpen(false)}
        onAttachAudio={async (payload) => {
          await addLocalMedia({
            catatanId,
            tipe: 'audio',
            ...payload,
          });
          await syncLampiranIdsAfterMutation();
          showSnackbar('Rekaman suara dilampirkan ke catatan.');
        }}
      />

      {/* Lightbox pratinjau foto layar penuh */}
      {lightboxImage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau foto"
          >
            <div className="w-full max-w-3xl flex items-center justify-between pb-3">
              <span className="m3-body-medium text-white truncate">{lightboxImage.name}</span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Tutup pratinjau foto"
                className="w-12 h-12 rounded-full bg-[var(--sketch-paper)]/15 text-white flex items-center justify-center m3-state"
              >
                <MaterialIcon name="close" />
              </button>
            </div>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              className="max-h-[80dvh] max-w-full rounded-md object-contain"
            />
          </div>,
          document.body
        )}
    </section>
  );
}
