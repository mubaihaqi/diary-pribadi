import { useEffect, useState } from 'react';
import type { CatatanRecord, KategoriCatatan, MediaRecord } from '../db/database';
import { listMediaForCatatan } from '../db/mediaRepo';
import { useAppStore } from '../stores/useAppStore';
import { createSearchExcerpt, splitHighlightSegments } from '../utils/catatanHelpers';
import { formatTanggalCatatan } from '../utils/tanggal';
import { KategoriChip } from './KategoriChip';
import { MaterialIcon } from './MaterialIcon';

interface CatatanCardProps {
  catatan: CatatanRecord;
  onOpen: (catatan: CatatanRecord) => void;
  highlightQuery?: string;
}

const CARD_BORDER_TOKENS: Record<KategoriCatatan, string> = {
  Lihat: 'var(--md-cat-lihat-border)',
  Dengar: 'var(--md-cat-dengar-border)',
  Tulis: 'var(--md-cat-tulis-border)',
  Makan: 'var(--md-cat-makan-border)',
};

function HighlightedText({ text, query }: { text: string; query?: string }) {
  if (!query || !query.trim()) {
    return <>{text}</>;
  }
  const segments = splitHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.match ? (
          <mark
            key={idx}
            className="bg-tertiary-container text-on-tertiary-container rounded-xs px-0.5"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}

export function CatatanCard({ catatan, onOpen, highlightQuery }: CatatanCardProps) {
  const mediaVersion = useAppStore((s) => s.mediaVersion);
  const [mediaSummary, setMediaSummary] = useState<{
    photoCount: number;
    audioCount: number;
    thumbBlob?: Blob;
  }>({ photoCount: 0, audioCount: 0 });
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if ((catatan.lampiranIds?.length ?? 0) === 0) {
      setMediaSummary({ photoCount: 0, audioCount: 0 });
      return undefined;
    }

    void listMediaForCatatan(catatan.id).then((items: MediaRecord[]) => {
      if (!active) return;
      const photos = items.filter((m) => m.tipe === 'foto');
      const audios = items.filter((m) => m.tipe === 'audio');
      const firstPhotoWithBlob = photos.find((p) => Boolean(p.blob));
      setMediaSummary({
        photoCount: photos.length,
        audioCount: audios.length,
        thumbBlob: firstPhotoWithBlob?.blob,
      });
    });

    return () => {
      active = false;
    };
  }, [catatan.id, catatan.lampiranIds, mediaVersion]);

  useEffect(() => {
    if (!mediaSummary.thumbBlob) {
      setThumbUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(mediaSummary.thumbBlob);
    setThumbUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [mediaSummary.thumbBlob]);

  const judulTampil = catatan.judul.trim() || 'Tanpa judul';
  const previewTeks = highlightQuery?.trim()
    ? createSearchExcerpt(catatan.teksPolos, highlightQuery, 180)
    : catatan.teksPolos.replace(/\s+/g, ' ').trim();

  const fontPreviewClass =
    catatan.font === 'Serif'
      ? 'font-serif'
      : catatan.font === 'Script'
        ? 'font-script text-[17px] leading-[22px]'
        : 'font-sans';

  const totalFallbackCount =
    mediaSummary.photoCount + mediaSummary.audioCount > 0
      ? 0
      : catatan.lampiranIds?.length ?? 0;

  return (
    <article className="break-inside-avoid mb-3.5 last:mb-0">
      <button
        type="button"
        onClick={() => onOpen(catatan)}
        style={{ borderColor: CARD_BORDER_TOKENS[catatan.kategori] }}
        className="w-full text-left rounded-3xl bg-surface-container-lowest border shadow-[var(--elevation-card)] overflow-hidden m3-state block"
      >
        {thumbUrl && (
          <div className="w-full aspect-[16/10] bg-surface-container overflow-hidden">
            <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}

        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="m3-label-medium text-on-surface-variant whitespace-nowrap">
              {formatTanggalCatatan(catatan.tanggal)}
            </span>
            <KategoriChip kategori={catatan.kategori} size="sm" />
          </div>

          <h3 className="text-[16px] leading-[22px] font-semibold text-on-surface line-clamp-2">
            <HighlightedText text={judulTampil} query={highlightQuery} />
          </h3>

          {previewTeks ? (
            <p className={`m3-body-medium text-on-surface-variant line-clamp-4 ${fontPreviewClass}`}>
              <HighlightedText text={previewTeks} query={highlightQuery} />
            </p>
          ) : !thumbUrl ? (
            <p className="m3-body-medium text-on-surface-variant/75 italic">Belum ada isi teks</p>
          ) : null}

          {(mediaSummary.photoCount > 0 ||
            mediaSummary.audioCount > 0 ||
            totalFallbackCount > 0) && (
            <div className="pt-0.5 flex items-center gap-3 m3-label-medium text-on-surface-variant">
              {mediaSummary.photoCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon name="image" className="text-[15px]" />
                  <span>{mediaSummary.photoCount}</span>
                </span>
              )}
              {mediaSummary.audioCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon name="mic" className="text-[15px]" />
                  <span>{mediaSummary.audioCount}</span>
                </span>
              )}
              {totalFallbackCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon name="attach_file" className="text-[15px]" />
                  <span>{totalFallbackCount}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </button>
    </article>
  );
}
