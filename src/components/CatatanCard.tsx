import { useEffect, useMemo, useState } from 'react';
import { getFontClass, type CatatanRecord, type MediaRecord } from '../db/database';
import { KATEGORI_AKTIF } from '../config/fitur';
import { getWarnaOption } from '../config/warna';
import { resolveKoleksiId } from '../db/koleksiRepo';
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
  layout?: 'grid' | 'list';
  compactGrid?: boolean;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (catatan: CatatanRecord) => void;
}

const PREVIEW_CLAMPS = ['line-clamp-4', 'line-clamp-5', 'line-clamp-6'];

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

export function CatatanCard({
  catatan,
  onOpen,
  highlightQuery,
  layout = 'grid',
  compactGrid = false,
  selectionMode = false,
  selected = false,
  onToggleSelect,
}: CatatanCardProps) {
  const mediaVersion = useAppStore((s) => s.mediaVersion);
  const koleksiList = useAppStore((s) => s.koleksiList);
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

  const baseFontClass = getFontClass(catatan.font);
  const fontPreviewClass =
    catatan.font === 'Script'
      ? `${baseFontClass} ${compactGrid ? 'text-[16px] leading-[20px] desktop:text-[14.5px] desktop:leading-[19px]' : 'text-[17px] leading-[22px]'}`
      : baseFontClass;

  const totalFallbackCount =
    mediaSummary.photoCount + mediaSummary.audioCount > 0
      ? 0
      : catatan.lampiranIds?.length ?? 0;

  const tagBorderColor = useMemo(() => {
    const activeId = resolveKoleksiId(catatan);
    if (!activeId) return undefined;
    const matched = koleksiList.find((k) => k.id === activeId);
    return matched ? getWarnaOption(matched.warna)?.dot : undefined;
  }, [catatan, koleksiList]);

  const handleCardClick = () => {
    if (selectionMode) {
      onToggleSelect?.(catatan);
    } else {
      onOpen(catatan);
    }
  };

  if (layout === 'list') {
    return (
      <article className="w-full">
        <button
          type="button"
          onClick={handleCardClick}
          data-testid={`catatan-card-${catatan.id}`}
          aria-pressed={selectionMode ? selected : undefined}
          style={{
            backgroundColor: 'var(--glass-card-bg)',
            padding: 'var(--ui-card-list-padding)',
            border: selected
              ? '2px solid var(--md-primary)'
              : tagBorderColor
                ? `2px solid ${tagBorderColor}`
                : '1px solid var(--glass-border)',
          }}
          className="soft-card backdrop-blur-md w-full text-left flex items-center gap-3 transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.99]"
        >
          {/* Ikon centang mode pilih banyak dinonaktifkan sementara (indikator dipilih cukup lewat warna border)
          {selectionMode && (
            <span
              data-testid={`catatan-select-checkbox-${catatan.id}`}
              className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center transition-colors ${
                selected
                  ? 'bg-primary text-on-primary'
                  : 'border-2 border-on-surface-variant/50 bg-[var(--sketch-paper)]'
              }`}
              aria-hidden="true"
            >
              {selected && <MaterialIcon name="check" className="text-[16px]" />}
            </span>
          )}
          */}

          {thumbUrl && (
            <div className="w-14 h-14 rounded-2xl bg-surface-container overflow-hidden shrink-0">
              <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="m3-label-medium text-on-surface-variant whitespace-nowrap">
                {formatTanggalCatatan(catatan.tanggal)}
              </span>
              {catatan.mood && (
                <span data-testid={`catatan-card-mood-${catatan.mood.toLowerCase()}`}>
                  <MoodSticker mood={catatan.mood} className="w-5 h-5" />
                </span>
              )}
              {KATEGORI_AKTIF && <KategoriChip kategori={catatan.kategori} size="sm" />}
            </div>

            <h3 className="text-[length:var(--ui-note-list-title-size)] leading-[var(--ui-note-list-title-lh)] font-extrabold text-on-surface truncate">
              <HighlightedText text={judulTampil} query={highlightQuery} />
            </h3>

            {previewTeks ? (
              <p className={`text-[length:var(--ui-note-body-size)] leading-[var(--ui-note-body-lh)] text-on-surface-variant line-clamp-1 ${fontPreviewClass}`}>
                <HighlightedText text={previewTeks} query={highlightQuery} />
              </p>
            ) : !thumbUrl ? (
              <p className="text-[length:var(--ui-note-body-size)] leading-[var(--ui-note-body-lh)] text-on-surface-variant/75 italic">Belum ada isi teks</p>
            ) : null}
          </div>

          {(mediaSummary.photoCount > 0 ||
            mediaSummary.audioCount > 0 ||
            totalFallbackCount > 0) && (
            <div className="flex flex-col items-end gap-1 shrink-0 m3-label-medium text-on-surface-variant">
              {mediaSummary.photoCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon name="image" className="text-[14px]" />
                  <span>{mediaSummary.photoCount}</span>
                </span>
              )}
              {mediaSummary.audioCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon name="mic" className="text-[14px]" />
                  <span>{mediaSummary.audioCount}</span>
                </span>
              )}
              {totalFallbackCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon name="attach_file" className="text-[14px]" />
                  <span>{totalFallbackCount}</span>
                </span>
              )}
            </div>
          )}
        </button>
      </article>
    );
  }

  return (
    <article className="break-inside-avoid mb-[var(--ui-card-mb)] last:mb-0">
      <button
        type="button"
        onClick={handleCardClick}
        data-testid={`catatan-card-${catatan.id}`}
        aria-pressed={selectionMode ? selected : undefined}
        style={{
          backgroundColor: 'var(--glass-card-bg)',
          border: selected
            ? '2px solid var(--md-primary)'
            : tagBorderColor
              ? `2px solid ${tagBorderColor}`
              : '1px solid var(--glass-border)',
        }}
        className="soft-card backdrop-blur-md relative w-full text-left overflow-hidden block transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
      >
        {/* Ikon centang mode pilih banyak dinonaktifkan sementara (indikator dipilih cukup lewat warna border)
        {selectionMode && (
          <span
            data-testid={`catatan-select-checkbox-${catatan.id}`}
            className={`absolute top-2.5 right-2.5 z-10 w-6 h-6 rounded-full flex items-center justify-center shadow-sm transition-colors ${
              selected
                ? 'bg-primary text-on-primary'
                : 'border-2 border-on-surface-variant/60 bg-[var(--sketch-paper)]/90'
            }`}
            aria-hidden="true"
          >
            {selected && <MaterialIcon name="check" className="text-[15px]" />}
          </span>
        )}
        */}
        {thumbUrl && (
          <div
            className={`bg-surface-container overflow-hidden ${
              compactGrid
                ? 'mx-2 mt-2 desktop:mx-1.5 desktop:mt-1.5 rounded-[14px] desktop:rounded-[11px]'
                : 'mx-2 mt-2 rounded-[14px]'
            } ${['aspect-[4/5]', 'aspect-[16/11]', 'aspect-square'][seed % 3]}`}
          >
            <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}

        <div
          style={{ padding: 'var(--ui-card-padding)' }}
          className={compactGrid ? 'space-y-1.5 desktop:space-y-1' : 'space-y-1.5'}
        >
          <div className="flex items-center justify-between gap-2 desktop:gap-1 flex-wrap">
            <span
              className={`m3-label-medium text-on-surface-variant whitespace-nowrap ${
                compactGrid ? 'desktop:text-[11px] desktop:leading-tight' : ''
              }`}
            >
              {formatTanggalCatatan(catatan.tanggal)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {catatan.mood && (
                <span data-testid={`catatan-card-mood-${catatan.mood.toLowerCase()}`} className="-rotate-6">
                  <MoodSticker
                    mood={catatan.mood}
                    className={compactGrid ? 'w-7 h-7 tablet:w-6 tablet:h-6 desktop:w-5 desktop:h-5' : 'w-7 h-7'}
                  />
                </span>
              )}
              {KATEGORI_AKTIF && <KategoriChip kategori={catatan.kategori} size="sm" />}
            </span>
          </div>

          <h3 className="text-[length:var(--ui-note-title-size)] leading-[var(--ui-note-title-lh)] font-extrabold text-on-surface line-clamp-3">
            <HighlightedText text={judulTampil} query={highlightQuery} />
          </h3>

          {previewTeks ? (
            <p className={`text-[length:var(--ui-note-body-size)] leading-[var(--ui-note-body-lh)] text-on-surface-variant ${previewClamp} ${fontPreviewClass}`}>
              <HighlightedText text={previewTeks} query={highlightQuery} />
            </p>
          ) : !thumbUrl ? (
            <p className="text-[length:var(--ui-note-body-size)] leading-[var(--ui-note-body-lh)] text-on-surface-variant/75 italic">Belum ada isi teks</p>
          ) : null}

          {(mediaSummary.photoCount > 0 ||
            mediaSummary.audioCount > 0 ||
            totalFallbackCount > 0) && (
            <div
              className={`pt-0.5 flex items-center m3-label-medium text-on-surface-variant ${
                compactGrid ? 'gap-3 desktop:gap-2 desktop:text-[11px]' : 'gap-3'
              }`}
            >
              {mediaSummary.photoCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon
                    name="image"
                    className={compactGrid ? 'text-[15px] desktop:text-[13px]' : 'text-[15px]'}
                  />
                  <span>{mediaSummary.photoCount}</span>
                </span>
              )}
              {mediaSummary.audioCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon
                    name="mic"
                    className={compactGrid ? 'text-[15px] desktop:text-[13px]' : 'text-[15px]'}
                  />
                  <span>{mediaSummary.audioCount}</span>
                </span>
              )}
              {totalFallbackCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MaterialIcon
                    name="attach_file"
                    className={compactGrid ? 'text-[15px] desktop:text-[13px]' : 'text-[15px]'}
                  />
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
