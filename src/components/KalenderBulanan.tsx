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
import { useEffect, useMemo, useState } from 'react';
import type { CatatanRecord, MoodCatatan } from '../db/database';
import { readScheduleCache, type CalendarEventItem } from '../google/calendarService';
import { useAppStore } from '../stores/useAppStore';
import { formatTanggalCatatanLengkap, getTodayIsoDate } from '../utils/tanggal';
import { CatatanCard } from './CatatanCard';
import { MaterialIcon } from './MaterialIcon';
import { MoodSticker } from './MoodSticker';

interface KalenderBulananProps {
  notes: readonly CatatanRecord[];
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  onOpenCatatan: (catatan: CatatanRecord) => void;
  onCreateForDate: (isoDate: string) => void;
}

const HARI_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

/** Mood dominan per tanggal: paling sering muncul; bila seri, mood catatan terbaru. */
export function computeDailyMoods(notes: readonly CatatanRecord[]): Map<string, MoodCatatan> {
  const perDay = new Map<string, Map<MoodCatatan, { count: number; latest: string }>>();
  for (const note of notes) {
    if (!note.mood) continue;
    const day = perDay.get(note.tanggal) ?? new Map();
    const prev = day.get(note.mood) ?? { count: 0, latest: '' };
    day.set(note.mood, {
      count: prev.count + 1,
      latest: note.updatedAt > prev.latest ? note.updatedAt : prev.latest,
    });
    perDay.set(note.tanggal, day);
  }
  const result = new Map<string, MoodCatatan>();
  for (const [iso, moods] of perDay) {
    let best: { mood: MoodCatatan; count: number; latest: string } | null = null;
    for (const [mood, info] of moods) {
      if (!best || info.count > best.count || (info.count === best.count && info.latest > best.latest)) {
        best = { mood, ...info };
      }
    }
    if (best) result.set(iso, best.mood);
  }
  return result;
}

export function KalenderBulanan({
  notes,
  selectedDate,
  onSelectDate,
  onOpenCatatan,
  onCreateForDate,
}: KalenderBulananProps) {
  const todayIso = getTodayIsoDate();
  const [bulanAktif, setBulanAktif] = useState(() => startOfMonth(new Date()));
  const googleConnected = useAppStore((s) => s.googleConnected);
  const googleEmail = useAppStore((s) => s.googleEmail);
  const showCalendarCard = useAppStore((s) => s.showCalendarCard);
  const [googleEventsByDate, setGoogleEventsByDate] = useState<Map<string, CalendarEventItem[]>>(
    () => new Map()
  );

  useEffect(() => {
    if (!googleConnected || !showCalendarCard) {
      setGoogleEventsByDate(new Map());
      return undefined;
    }
    let active = true;
    void readScheduleCache(googleEmail).then((cache) => {
      if (!active || !cache) return;
      const map = new Map<string, CalendarEventItem[]>();
      for (const day of [...(cache.monthDays ?? []), ...(cache.days ?? [])]) {
        if (day.events.length > 0 && !map.has(day.dayIso)) {
          map.set(day.dayIso, day.events);
        }
      }
      setGoogleEventsByDate(map);
    });
    return () => {
      active = false;
    };
  }, [googleConnected, googleEmail, showCalendarCard, notes]);

  const countsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const note of notes) map.set(note.tanggal, (map.get(note.tanggal) ?? 0) + 1);
    return map;
  }, [notes]);

  const moodByDate = useMemo(() => computeDailyMoods(notes), [notes]);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(bulanAktif);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(endOfMonth(bulanAktif), { weekStartsOn: 1 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [bulanAktif]);

  const notesForSelectedDate = useMemo(
    () => notes.filter((note) => note.tanggal === selectedDate),
    [notes, selectedDate]
  );

  const labelBulan = format(bulanAktif, 'MMMM yyyy', { locale: localeId });

  return (
    <div className="w-full min-w-0 space-y-5">
      <section aria-label="Kalender bulanan" className="soft-card w-full bg-[var(--sketch-paper)] p-4 tablet:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 data-testid="calendar-month-label" className="text-[17px] font-extrabold text-on-surface capitalize truncate pl-1">
            {labelBulan}
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setBulanAktif(startOfMonth(now));
                onSelectDate(getTodayIsoDate(now));
              }}
              data-testid="calendar-today-button"
              className="h-9 px-3.5 rounded-full bg-[var(--accent-yellow)] text-[#1e1e1e] text-[13px] font-bold"
            >
              Hari ini
            </button>
            <button
              type="button"
              onClick={() => setBulanAktif((prev) => subMonths(prev, 1))}
              aria-label="Bulan sebelumnya"
              data-testid="calendar-previous-month-button"
              className="w-9 h-9 rounded-full bg-[var(--sketch-soft)] flex items-center justify-center text-on-surface"
            >
              <MaterialIcon name="chevron_left" className="text-[20px]" />
            </button>
            <button
              type="button"
              onClick={() => setBulanAktif((prev) => addMonths(prev, 1))}
              aria-label="Bulan berikutnya"
              data-testid="calendar-next-month-button"
              className="w-9 h-9 rounded-full bg-[var(--sketch-soft)] flex items-center justify-center text-on-surface"
            >
              <MaterialIcon name="chevron_right" className="text-[20px]" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center">
          {HARI_LABELS.map((hari) => (
            <span key={hari} className="text-[12px] font-bold text-on-surface-variant py-1">
              {hari}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {calendarDays.map((day) => {
            const iso = format(day, 'yyyy-MM-dd');
            const inCurrentMonth = isSameMonth(day, bulanAktif);
            const isToday = iso === todayIso;
            const isSelected = iso === selectedDate;
            const hasNotes = (countsByDate.get(iso) ?? 0) > 0;
            const hasCalendarEvents = (googleEventsByDate.get(iso)?.length ?? 0) > 0;
            const mood = moodByDate.get(iso);

            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  onSelectDate(iso);
                  if (!inCurrentMonth) setBulanAktif(startOfMonth(day));
                }}
                aria-label={`${formatTanggalCatatanLengkap(iso)}${hasNotes ? ', ada catatan' : ''}${hasCalendarEvents ? ', ada acara kalender' : ''}${mood ? `, mood ${mood}` : ''}`}
                aria-pressed={isSelected}
                data-testid={`calendar-day-${iso}`}
                className="flex flex-col items-center gap-0.5 py-0.5"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-[14px] transition-colors duration-200 ${
                    isSelected
                      ? 'bg-primary text-on-primary font-extrabold shadow-[var(--elevation-fab)]'
                      : isToday
                        ? 'ring-2 ring-primary text-primary font-extrabold'
                        : inCurrentMonth
                          ? 'text-on-surface font-semibold hover:bg-[var(--sketch-soft)]'
                          : 'text-on-surface-variant/40'
                  }`}
                >
                  {format(day, 'd')}
                </span>
                <span className="h-[18px] flex items-center justify-center gap-0.5" aria-hidden="true">
                  {mood ? (
                    <span data-testid={`calendar-mood-${iso}`}>
                      <MoodSticker mood={mood} className="w-[18px] h-[18px]" />
                    </span>
                  ) : hasNotes ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-coral)]" />
                  ) : null}
                  {hasCalendarEvents && (
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="w-full space-y-3" aria-label="Catatan pada tanggal terpilih">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-extrabold text-on-surface capitalize min-w-0 truncate">
            {formatTanggalCatatanLengkap(selectedDate)}
          </h3>
          <button
            type="button"
            onClick={() => onCreateForDate(selectedDate)}
            data-testid="calendar-add-note-button"
            className="h-9 px-4 rounded-full bg-primary text-on-primary text-[13px] inline-flex items-center gap-1.5 shrink-0"
          >
            <MaterialIcon name="add" className="text-[18px]" />
            <span>Tambah</span>
          </button>
        </div>

        {(googleEventsByDate.get(selectedDate)?.length ?? 0) > 0 && (
          <div className="soft-card bg-[var(--accent-sky)] p-3.5 space-y-2">
            <p className="text-[12px] font-bold text-on-surface flex items-center gap-1.5">
              <MaterialIcon name="event" className="text-[16px] text-primary" />
              <span>Acara Google Calendar (baca saja)</span>
            </p>
            <ul className="space-y-1.5">
              {googleEventsByDate.get(selectedDate)!.map((ev) => (
                <li key={ev.id}>
                  <div className="w-full text-left flex items-center gap-2 rounded-2xl bg-[var(--sketch-paper)] px-3 py-2 shadow-[var(--elevation-card)]">
                    <span className="text-[11px] font-bold text-primary whitespace-nowrap min-w-[46px]">
                      {ev.allDay ? 'Seharian' : ev.continued ? 'Lanjut' : ev.startTime}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-on-surface">
                        {ev.title}
                      </span>
                      {(ev.calendarName || ev.location) && (
                        <span className="block truncate text-[11px] text-on-surface-variant">
                          {[ev.calendarName ?? '', ev.location].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {notesForSelectedDate.length === 0 ? (
          <div className="soft-card bg-[var(--sketch-paper)] px-4 py-7 text-center">
            <p className="m3-body-medium text-on-surface-variant">Belum ada catatan pada tanggal ini.</p>
          </div>
        ) : (
          <div className="columns-2 tablet:columns-3 gap-3">
            {notesForSelectedDate.map((note) => (
              <CatatanCard key={note.id} catatan={note} onOpen={onOpenCatatan} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
