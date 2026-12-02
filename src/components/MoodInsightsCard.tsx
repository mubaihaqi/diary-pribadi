import { useMemo, useState } from 'react';
import { addMonths, format, startOfMonth, subMonths } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { useAppStore } from '../stores/useAppStore';
import { countMoodsForMonth } from '../utils/rekapMood';
import { MaterialIcon } from './MaterialIcon';
import { MOOD_OPTIONS, MoodSticker } from './MoodSticker';

/** Kartu Profil: jumlah mood bulan ini dalam grafik batang bulat. */
export function MoodInsightsCard() {
  const catatanList = useAppStore((s) => s.catatanList);
  const [bulan, setBulan] = useState(() => startOfMonth(new Date()));
  const isCurrentMonth = format(bulan, 'yyyy-MM') === format(new Date(), 'yyyy-MM');

  const { counts, withMood, total } = useMemo(
    () => countMoodsForMonth(catatanList, format(bulan, 'yyyy-MM')),
    [catatanList, bulan]
  );
  const max = Math.max(1, ...Object.values(counts));
  const topMood = withMood > 0 ? MOOD_OPTIONS.reduce((best, opt) => (counts[opt.id] > counts[best.id] ? opt : best)) : null;

  return (
    <section data-testid="mood-insights-card" aria-label="Statistik mood bulanan" className="soft-card w-full bg-[var(--sketch-paper)] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[17px] font-extrabold text-on-surface">Mood bulan ini</h2>
          <p data-testid="mood-insights-summary" className="m3-body-medium text-on-surface-variant">
            <span className="capitalize">{format(bulan, 'MMMM yyyy', { locale: localeId })}</span> · {withMood} dari {total} catatan bermood
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setBulan((b) => subMonths(b, 1))}
            aria-label="Bulan sebelumnya"
            data-testid="mood-insights-prev-button"
            className="w-9 h-9 rounded-full bg-[var(--sketch-soft)] flex items-center justify-center"
          >
            <MaterialIcon name="chevron_left" className="text-[20px]" />
          </button>
          <button
            type="button"
            onClick={() => setBulan((b) => addMonths(b, 1))}
            disabled={isCurrentMonth}
            aria-label="Bulan berikutnya"
            data-testid="mood-insights-next-button"
            className="w-9 h-9 rounded-full bg-[var(--sketch-soft)] flex items-center justify-center disabled:opacity-35"
          >
            <MaterialIcon name="chevron_right" className="text-[20px]" />
          </button>
        </div>
      </div>

      {withMood === 0 ? (
        <p className="rounded-2xl bg-[var(--sketch-soft)] px-4 py-4 m3-body-medium text-on-surface-variant text-center">
          Belum ada mood di bulan ini. Pilih stiker mood saat menulis catatan.
        </p>
      ) : (
        <>
          <ul className="space-y-2.5">
            {MOOD_OPTIONS.map((opt) => {
              const count = counts[opt.id];
              return (
                <li key={opt.id} data-testid={`mood-insights-row-${opt.id.toLowerCase()}`} className="flex items-center gap-3">
                  <MoodSticker mood={opt.id} className="w-8 h-8 shrink-0" />
                  <span className="w-[68px] text-[13px] font-bold text-on-surface shrink-0">{opt.label}</span>
                  <span className="flex-1 h-3.5 rounded-full bg-[var(--sketch-soft)] overflow-hidden">
                    <span
                      className="block h-full rounded-full transition-[width] duration-500 ease-emphasized"
                      style={{ width: `${(count / max) * 100}%`, backgroundColor: opt.fill, minWidth: count > 0 ? 14 : 0 }}
                    />
                  </span>
                  <span className="w-6 text-right text-[14px] font-extrabold text-on-surface tabular-nums">{count}</span>
                </li>
              );
            })}
          </ul>
          {topMood && (
            <p className="rounded-full bg-[var(--accent-yellow-soft)] px-4 py-2 text-[13px] font-bold text-on-surface text-center">
              Paling sering: {topMood.label} {isCurrentMonth ? 'bulan ini' : 'di bulan itu'}
            </p>
          )}
        </>
      )}
    </section>
  );
}
