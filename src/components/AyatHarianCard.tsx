import { useCallback, useEffect, useRef, useState } from 'react';
import type { AyatItem } from '../data/ayatHarian';
import { formatRujukanAyat, formatTeksSalinAyat } from '../utils/ayatHarian';
import { MaterialIcon } from './MaterialIcon';

interface AyatHarianCardProps {
  ayat: AyatItem;
  hasHomeBackground?: boolean;
}

const AUTO_SLIDE_INTERVAL_MS = 6000;

async function salinKePapanKlip(teks: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(teks);
      return true;
    } catch {
      // Lanjutkan ke fallback execCommand di bawah.
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = teks;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function AyatHarianCard({ ayat, hasHomeBackground = false }: AyatHarianCardProps) {
  const [copied, setCopied] = useState(false);
  const [activeSlide, setActiveSlide] = useState<0 | 1>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const resumeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window === 'undefined') return;
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
    };
  }, []);

  const goToSlide = useCallback(
    (index: 0 | 1, instant = false) => {
      setActiveSlide(index);
      const track = carouselRef.current;
      if (!track || track.clientWidth <= 0) return;
      const targetLeft = index * track.clientWidth;
      if (typeof track.scrollTo === 'function') {
        track.scrollTo({
          left: targetLeft,
          behavior: instant || reducedMotion ? 'auto' : 'smooth',
        });
      } else {
        track.scrollLeft = targetLeft;
      }
    },
    [reducedMotion],
  );

  useEffect(() => {
    goToSlide(0, true);
  }, [ayat.id, goToSlide]);

  useEffect(() => {
    if (reducedMotion || isPaused || typeof window === 'undefined') return undefined;
    const timer = window.setInterval(() => {
      const next: 0 | 1 = activeSlide === 0 ? 1 : 0;
      goToSlide(next);
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [activeSlide, reducedMotion, isPaused, goToSlide]);

  const scheduleResume = () => {
    if (typeof window === 'undefined') return;
    if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = window.setTimeout(() => setIsPaused(false), AUTO_SLIDE_INTERVAL_MS);
  };

  const handleTrackScroll = () => {
    const track = carouselRef.current;
    if (!track || track.clientWidth <= 0) return;
    const next: 0 | 1 = Math.round(track.scrollLeft / track.clientWidth) >= 1 ? 1 : 0;
    if (next !== activeSlide) setActiveSlide(next);
  };

  const rujukan = formatRujukanAyat(ayat);

  const handleCopy = async () => {
    const ok = await salinKePapanKlip(formatTeksSalinAyat(ayat));
    if (!ok) return;
    setCopied(true);
    if (typeof window !== 'undefined') {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      aria-label="Kartu Ayat Harian"
      data-testid="ayat-harian-card"
      data-auto-slide={reducedMotion ? 'disabled' : 'enabled'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={() => {
        setIsPaused(true);
        scheduleResume();
      }}
      style={
        hasHomeBackground
          ? {
              backgroundColor: 'var(--glass-card-bg)',
              border: '1px solid var(--glass-border)',
            }
          : undefined
      }
      className={`soft-card w-full px-3.5 py-2.5 tablet:px-4 tablet:py-3 space-y-2 ${
        hasHomeBackground
          ? 'backdrop-blur-md'
          : 'bg-[var(--sketch-paper)] border border-[var(--md-outline-variant)]'
      }`}
    >
      {/* Carousel 2 slide (geser horizontal manual & auto-geser) */}
      <div
        ref={carouselRef}
        onScroll={handleTrackScroll}
        role="region"
        aria-roledescription="carousel"
        aria-label="Teks Arab dan terjemahan ayat"
        data-testid="ayat-harian-carousel"
        className={`w-full flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          reducedMotion ? 'scroll-auto' : 'scroll-smooth'
        }`}
      >
        {/* Slide 1: Teks Arab */}
        <div
          aria-hidden={activeSlide !== 0}
          data-testid="ayat-harian-slide-arab"
          className="w-full shrink-0 snap-center max-h-[168px] overflow-y-auto overscroll-contain px-0.5 py-1.5 flex flex-col"
        >
          <p
            dir="rtl"
            lang="ar"
            data-testid="ayat-harian-arab"
            className="w-full my-auto py-0.5 font-arab text-[1rem] tablet:text-[1.125rem] leading-[2] text-right text-on-surface break-words"
          >
            {ayat.arab}
          </p>
        </div>

        {/* Slide 2: Terjemahan Indonesia */}
        <div
          aria-hidden={activeSlide !== 1}
          data-testid="ayat-harian-slide-terjemah"
          className="w-full shrink-0 snap-center max-h-[168px] overflow-y-auto overscroll-contain px-0.5 py-1.5 flex flex-col"
        >
          <p
            data-testid="ayat-harian-terjemah"
            className="w-full my-auto py-0.5 text-[0.75rem] tablet:text-[0.8125rem] leading-[1.55] text-on-surface-variant"
          >
            “{ayat.terjemah}”
          </p>
        </div>
      </div>

      {/* Baris kontrol ringkas: Rujukan · Indikator 2 slide · Tombol Salin */}
      <div className="flex items-center justify-between gap-2">
        <span
          data-testid="ayat-harian-rujukan"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--accent-mint)] text-[var(--md-on-primary-container)] text-[11px] font-bold truncate"
        >
          <MaterialIcon name="menu_book" className="text-[13px] shrink-0" />
          <span className="truncate">{rujukan}</span>
        </span>

        <div className="flex items-center gap-1.5 shrink-0" role="tablist" aria-label="Pilih slide ayat">
          {(
            [
              { idx: 0 as const, label: 'Teks Arab' },
              { idx: 1 as const, label: 'Terjemahan' },
            ]
          ).map((dot) => {
            const active = activeSlide === dot.idx;
            return (
              <button
                key={dot.idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={dot.label}
                data-testid={`ayat-harian-dot-${dot.idx}`}
                onClick={() => {
                  setIsPaused(true);
                  goToSlide(dot.idx);
                  scheduleResume();
                }}
                className={`h-1.5 rounded-full transition-all ${
                  active
                    ? 'w-4 bg-primary'
                    : 'w-1.5 bg-[var(--md-outline)] hover:bg-on-surface-variant'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label={`Salin ayat ${rujukan}`}
          data-testid="ayat-harian-copy-button"
          className={`h-7 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors m3-state ${
            copied
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-[var(--sketch-soft)] text-on-surface hover:bg-[var(--accent-mint)] hover:text-[var(--md-on-primary-container)]'
          }`}
        >
          <MaterialIcon name={copied ? 'check' : 'content_copy'} className="text-[13px]" />
          <span>{copied ? 'Tersalin' : 'Salin'}</span>
        </button>
      </div>
    </section>
  );
}
