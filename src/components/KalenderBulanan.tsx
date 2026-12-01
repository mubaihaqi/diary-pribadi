import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { useMemo, useState } from 'react';
import type { CatatanRecord } from '../db/database';
import { formatTanggalCatatanLengkap, getTodayIsoDate } from '../utils/tanggal';
import { CatatanCard } from './CatatanCard';
import { MaterialIcon } from './MaterialIcon';

interface KalenderBulananProps {
  notes: readonly CatatanRecord[];
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  onOpenCatatan: (catatan: CatatanRecord) => void;
  onCreateForDate: (isoDate: string) => void;
}

const HARI_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function KalenderBulanan({
  notes,
  selectedDate,
  onSelectDate,
  onOpenCatatan,
  onCreateForDate,
}: KalenderBulananProps) {
  const todayIso = getTodayIsoDate();
  const [bulanAktif, setBulanAktif] = useState(() => startOfMonth(new Date()));

  const countsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const note of notes) {
      map.set(note.tanggal, (map.get(note.tanggal) ?? 0) + 1);
    }
    return map;
  }, [notes]);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(bulanAktif);
    const monthEnd = endOfMonth(bulanAktif);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [bulanAktif]);

  const notesForSelectedDate = useMemo(
    () => notes.filter((note) => note.tanggal === selectedDate),
    [notes, selectedDate]
  );

  const labelBulan = format(bulanAktif, 'MMMM yyyy', { locale: localeId });

  return (
    <div className="w-full min-w-0 space-y-5">
      <section
        aria-label="Kalender bulanan"
        className="w-full rounded-3xl bg-surface-container-lowest p-4 tablet:p-5 border border-outline-variant/80 shadow-[var(--elevation-card)] space-y-3"
      >
        {/* Header navigasi bulan */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 min-w-0">
            <button
              type="button"
              onClick={() => setBulanAktif((prev) => subMonths(prev, 1))}
              aria-label="Bulan sebelumnya"
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant m3-state shrink-0"
            >
              <MaterialIcon name="chevron_left" />
            </button>
            <h3 className="m3-title-medium text-on-surface capitalize text-center truncate px-1">
              {labelBulan}
            </h3>
            <button
              type="button"
              onClick={() => setBulanAktif((prev) => addMonths(prev, 1))}
              aria-label="Bulan berikutnya"
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant m3-state shrink-0"
            >
              <MaterialIcon name="chevron_right" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setBulanAktif(startOfMonth(now));
              onSelectDate(getTodayIsoDate(now));
            }}
            className="h-10 px-4 rounded-full bg-primary-container text-on-primary-container m3-label-large shrink-0 m3-state"
          >
            Hari ini
          </button>
        </div>

        {/* Nama hari */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {HARI_LABELS.map((hari) => (
            <span key={hari} className="m3-label-medium text-on-surface-variant py-1">
              {hari}
            </span>
          ))}
        </div>

        {/* Grid tanggal */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((day) => {
            const iso = format(day, 'yyyy-MM-dd');
            const inCurrentMonth = isSameMonth(day, bulanAktif);
            const isToday = iso === todayIso;
            const isSelected = iso === selectedDate;
            const hasNotes = (countsByDate.get(iso) ?? 0) > 0;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  onSelectDate(iso);
                  if (!inCurrentMonth) {
                    setBulanAktif(startOfMonth(day));
                  }
                }}
                aria-label={`${formatTanggalCatatanLengkap(iso)}${hasNotes ? ', ada catatan' : ''}`}
                aria-pressed={isSelected}
                className={`min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors m3-state ${
                  isSelected
                    ? 'bg-primary text-on-primary font-medium shadow-sm'
                    : isToday
                      ? 'bg-primary-container text-on-primary-container font-medium'
                      : inCurrentMonth
                        ? 'text-on-surface'
                        : 'text-on-surface-variant/45'
                }`}
              >
                <span className="m3-body-medium leading-none">{format(day, 'd')}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasNotes
                      ? isSelected
                        ? 'bg-on-primary'
                        : 'bg-tertiary'
                      : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Daftar catatan pada tanggal terpilih */}
      <section className="w-full space-y-3" aria-label="Catatan pada tanggal terpilih">
        <div className="flex items-center justify-between gap-2">
          <h3 className="m3-title-medium text-on-surface capitalize min-w-0 truncate">
            {formatTanggalCatatanLengkap(selectedDate)}
          </h3>
          <button
            type="button"
            onClick={() => onCreateForDate(selectedDate)}
            className="h-10 px-4 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-1.5 shrink-0 shadow-sm m3-state"
          >
            <MaterialIcon name="add" className="text-[18px]" />
            <span>Tambah</span>
          </button>
        </div>

        {notesForSelectedDate.length === 0 ? (
          <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] px-4 py-8 text-center space-y-2">
            <p className="m3-body-medium text-on-surface-variant">
              Belum ada catatan pada tanggal ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-3">
            {notesForSelectedDate.map((note) => (
              <CatatanCard key={note.id} catatan={note} onOpen={onOpenCatatan} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
