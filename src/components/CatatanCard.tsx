import { useEffect, useState } from 'react';
import type { CatatanRecord, MediaRecord, MoodCatatan } from '../db/database';
import { KATEGORI_AKTIF } from '../config/fitur';
import { listMediaForCatatan } from '../db/mediaRepo';
import { useAppStore } from '../stores/useAppStore';
import { createSearchExcerpt, splitHighlightSegments } from '../utils/catatanHelpers';
import { formatTanggalCatatan } from '../utils/tanggal';
import { KategoriChip } from './KategoriChip';
import { MaterialIcon } from './MaterialIcon';
import { MoodSticker } from './MoodSticker';

interface CatatanCardProps {
  catatan: CatatanRecord;
  onOpen: (catatan: CatatanRecord) => void;
  highlightQuery?: string;
}


const MOOD_FILL: Record<MoodCatatan, string> = {
  Senang: 'var(--accent-yellow-soft)',
  Tenang: 'var(--accent-mint)',
  Semangat: 'var(--accent-pink)',
  Lelah: 'var(--accent-sky)',
  Sedih: 'var(--accent-sky)',
  Marah: 'var(--accent-pink)',
};

// Variasi pastel & panjang pratinjau yang stabil per catatan agar grid masonry terasa dinamis.
const PASTEL_FILLS = [
  'var(--sketch-paper)',
  'var(--accent-mint)',
  'var(--sketch-paper)',
  'var(--accent-yellow-soft)',
  'var(--accent-pink)',
  'var(--sketch-paper)',
  'var(--accent-sky)',
];
const PREVIEW_CLAMPS = ['line-clamp-3', 'line-clamp-6', 'line-clamp-4', 'line-clamp-8', 'line-clamp-5'];

function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash;
}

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
            className="bg-[var(--accent-yellow)] text-[#1e1e1e] rounded-md px-0.5"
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
  const seed = hashId(catatan.id);
  const previewClamp = highlightQuery?.trim() ? 'line-clamp-4' : PREVIEW_CLAMPS[seed % PREVIEW_CLAMPS.length];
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
    <article className="break-inside-avoid mb-3 last:mb-0">
      <button
        type="button"
        onClick={() => onOpen(catatan)}
        data-testid={`catatan-card-${catatan.id}`}
        style={{
          backgroundColor: catatan.mood ? MOOD_FILL[catatan.mood] : PASTEL_FILLS[seed % PASTEL_FILLS.length],
        }}
        className="soft-card w-full text-left overflow-hidden block transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
      >
        {thumbUrl && (
          <div className={`mx-2 mt-2 rounded-[20px] bg-surface-container overflow-hidden ${['aspect-[4/5]', 'aspect-[16/11]', 'aspect-square'][seed % 3]}`}>
            <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}

        <div className="p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="m3-label-medium text-on-surface-variant whitespace-nowrap">
              {formatTanggalCatatan(catatan.tanggal)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {catatan.mood && (
                <span data-testid={`catatan-card-mood-${catatan.mood.toLowerCase()}`} className="-rotate-6">
                  <MoodSticker mood={catatan.mood} className="w-7 h-7" />
                </span>
              )}
              {KATEGORI_AKTIF && <KategoriChip kategori={catatan.kategori} size="sm" />}
            </span>
          </div>

          <h3 className="text-[16px] leading-[21px] font-extrabold text-on-surface line-clamp-3">
            <HighlightedText text={judulTampil} query={highlightQuery} />
          </h3>

          {previewTeks ? (
            <p className={`m3-body-medium text-on-surface-variant ${previewClamp} ${fontPreviewClass}`}>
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
