import type { CatatanRecord } from '../db/database';
import { createSearchExcerpt, splitHighlightSegments } from '../utils/catatanHelpers';
import { formatTanggalCatatan } from '../utils/tanggal';
import { KategoriChip } from './KategoriChip';

interface CatatanCardProps {
  catatan: CatatanRecord;
  onOpen: (catatan: CatatanRecord) => void;
  highlightQuery?: string;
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

  return (
    <article className="break-inside-avoid mb-3 last:mb-0">
      <button
        type="button"
        onClick={() => onOpen(catatan)}
        className="w-full text-left rounded-md bg-surface-container-high border border-outline-variant/30 p-3.5 space-y-2 m3-state block"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="m3-label-medium text-on-surface-variant whitespace-nowrap">
            {formatTanggalCatatan(catatan.tanggal)}
          </span>
          <KategoriChip kategori={catatan.kategori} size="sm" />
        </div>

        <h3 className="m3-title-medium text-on-surface line-clamp-2">
          <HighlightedText text={judulTampil} query={highlightQuery} />
        </h3>

        {previewTeks ? (
          <p className={`m3-body-medium text-on-surface-variant line-clamp-4 ${fontPreviewClass}`}>
            <HighlightedText text={previewTeks} query={highlightQuery} />
          </p>
        ) : (
          <p className="m3-body-medium text-on-surface-variant/65 italic">Belum ada isi teks</p>
        )}
      </button>
    </article>
  );
}
