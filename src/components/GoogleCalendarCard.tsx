import { useEffect, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { useAppStore } from '../stores/useAppStore';
import {
  CalendarError,
  fetchTodayTomorrowSchedule,
  getUsableCalendarToken,
  hasCalendarBeenEnabled,
  markCalendarEnabled,
  readScheduleCache,
  requestCalendarAccess,
  type CalendarDaySchedule,
  type CalendarScheduleCache,
} from '../google/calendarService';
import { GoogleAuthError, hasActiveCalendarScope } from '../google/gisAuth';
import { getTodayIsoDate } from '../utils/tanggal';
import { MaterialIcon } from './MaterialIcon';
import { SketchDoodle } from './SketchDoodle';

const DAY_STYLES = [
  { label: 'Hari ini', fill: 'var(--md-cat-makan-card)' },
  { label: 'Besok', fill: 'var(--md-cat-lihat-card)' },
];

/** Kartu jadwal Google Calendar (hari ini, besok, & agenda bulan aktif) milik akun Google yang sedang masuk. */
export function GoogleCalendarCard() {
  const googleConnected = useAppStore((s) => s.googleConnected);
  const googleEmail = useAppStore((s) => s.googleEmail);
  const isOnline = useAppStore((s) => s.isOnline);
  const openNewCatatan = useAppStore((s) => s.openNewCatatan);

  const [enabled, setEnabled] = useState(false);
  const [schedule, setSchedule] = useState<CalendarScheduleCache | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [showMonthAgenda, setShowMonthAgenda] = useState(false);

  useEffect(() => {
    if (!googleConnected) return undefined;
    let active = true;
    void Promise.all([hasCalendarBeenEnabled(), readScheduleCache(googleEmail)]).then(
      async ([wasEnabled, cached]) => {
        if (!active) return;
        const canAutoFetch = wasEnabled || hasActiveCalendarScope();
        setEnabled(canAutoFetch);
        setSchedule(cached);
        setIsReady(true);

        const token = getUsableCalendarToken();
        if (canAutoFetch && token && navigator.onLine) {
          try {
            const fresh = await fetchTodayTomorrowSchedule(token, googleEmail);
            if (!wasEnabled) await markCalendarEnabled();
            if (active) {
              setEnabled(true);
              setSchedule(fresh);
            }
          } catch {
            // Tetap tampilkan cache; pengguna dapat memuat ulang manual.
          }
        }
      }
    );
    return () => {
      active = false;
    };
  }, [googleConnected, googleEmail]);

  if (!googleConnected || !isReady) return null;

  const handleLoad = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const token =
        getUsableCalendarToken() ?? (await requestCalendarAccess(googleEmail || undefined));
      const fresh = await fetchTodayTomorrowSchedule(token, googleEmail);
      await markCalendarEnabled();
      setEnabled(true);
      setSchedule(fresh);
    } catch (error) {
      if (error instanceof CalendarError || error instanceof GoogleAuthError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Gagal memuat jadwal Kalender. Coba lagi sebentar lagi.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const todayIso = getTodayIsoDate();
  const tomorrowIso = getTodayIsoDate(addDays(parseISO(todayIso), 1));
  const days: CalendarDaySchedule[] =
    schedule?.days ?? [
      { dayIso: todayIso, events: [] },
      { dayIso: tomorrowIso, events: [] },
    ];

  const otherMonthDays = (schedule?.monthDays ?? []).filter(
    (d) => d.dayIso !== todayIso && d.dayIso !== tomorrowIso && d.events.length > 0
  );
  const upcomingMonthDays = otherMonthDays.filter((d) => d.dayIso > tomorrowIso);
  const displayedMonthDays = showMonthAgenda ? otherMonthDays : upcomingMonthDays.slice(0, 4);

  return (
    <section
      data-testid="google-calendar-card"
      aria-label="Jadwal Google Calendar"
      className="soft-card w-full bg-[var(--sketch-paper)] p-4 tablet:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-full bg-primary text-on-primary shadow-[var(--elevation-card)] flex items-center justify-center shrink-0">
            <MaterialIcon name="event" className="text-[22px]" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[17px] leading-6 font-extrabold text-on-surface">Jadwal Kalender</h2>
            <p data-testid="calendar-card-subtitle" className="m3-label-medium text-on-surface-variant truncate">
              {schedule
                ? `Diperbarui ${format(parseISO(schedule.fetchedAt), 'HH:mm')} · ${schedule.calendarsCount ?? 1} kalender${isOnline ? '' : ' · offline'}`
                : 'Hari ini, besok & bulan ini dari Google Calendar'}
            </p>
          </div>
        </div>
        {(enabled || schedule) && (
          <button
            type="button"
            onClick={() => void handleLoad()}
            disabled={isLoading || !isOnline}
            aria-label="Muat ulang jadwal Kalender"
            data-testid="calendar-card-refresh-button"
            className="sketch-button w-10 h-10 !rounded-full bg-[var(--accent-yellow)] text-[#1e1e1e] flex items-center justify-center shrink-0 disabled:opacity-45"
          >
            <MaterialIcon name="refresh" className={`text-[20px] ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {!schedule ? (
        <div className="flex flex-col tablet:flex-row items-center gap-4 rounded-2xl bg-[var(--sketch-soft)] p-4">
          <SketchDoodle variant="kalender" className="w-28 h-24 shrink-0" />
          <div className="flex-1 space-y-3 text-center tablet:text-left">
            <p className="m3-body-medium text-on-surface-variant">
              {enabled
                ? 'Ketuk untuk memuat jadwal terbaru dari semua Google Calendar aktifmu.'
                : 'Lihat acara hari ini, besok, dan bulan ini di samping catatanmu. Hanya dibaca, kalendermu tidak akan diubah.'}
            </p>
            <button
              type="button"
              onClick={() => void handleLoad()}
              disabled={isLoading || !isOnline}
              data-testid="calendar-card-connect-button"
              className="sketch-button h-11 px-5 bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 disabled:opacity-45"
            >
              <MaterialIcon name="calendar_month" className="text-[18px]" />
              <span>{isLoading ? 'Memuat jadwal…' : enabled ? 'Muat jadwal' : 'Tampilkan jadwalku'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 tablet:grid-cols-2 gap-3">
            {days.map((day, index) => (
              <div
                key={day.dayIso}
                data-testid={`calendar-day-block-${index === 0 ? 'today' : 'tomorrow'}`}
                style={{ backgroundColor: DAY_STYLES[index]?.fill }}
                className="rounded-3xl p-3.5 space-y-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[15px] font-extrabold text-on-surface">{DAY_STYLES[index]?.label}</p>
                  <p className="m3-label-medium text-on-surface-variant">
                    {format(parseISO(day.dayIso), 'EEE, d MMM', { locale: localeId })}
                  </p>
                </div>
                {day.events.length === 0 ? (
                  <p className="font-script text-[19px] leading-6 text-on-surface-variant">
                    Kosong, waktunya menulis ✎
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {day.events.map((event) => (
                      <li key={event.id}>
                        <button
                          type="button"
                          onClick={() => openNewCatatan(day.dayIso, event.title)}
                          aria-label={`Tulis catatan untuk acara ${event.title}`}
                          title="Ketuk untuk menulis catatan tentang acara ini"
                          data-testid="calendar-event-item"
                          className="group w-full text-left flex items-center gap-2.5 rounded-2xl bg-[var(--sketch-paper)] px-3 py-2 shadow-[var(--elevation-card)] hover:-translate-y-px active:scale-[0.98] transition-transform"
                        >
                          <span className="m3-label-medium font-semibold text-on-surface whitespace-nowrap min-w-[46px] pt-px">
                            {event.allDay ? 'Seharian' : event.continued ? 'Lanjut' : event.startTime}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block m3-body-medium text-on-surface truncate">{event.title}</span>
                            {(event.endTime || event.location || event.calendarName) && (
                              <span className="block text-[11px] leading-4 tracking-wide text-on-surface-variant truncate">
                                {[
                                  event.endTime ? `s.d. ${event.endTime}` : '',
                                  event.calendarName ?? '',
                                  event.location,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </span>
                          <span className="w-8 h-8 rounded-full bg-[var(--accent-mint)] text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-on-primary transition-colors">
                            <MaterialIcon name="edit_note" className="text-[18px]" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {otherMonthDays.length > 0 && (
            <div
              data-testid="calendar-month-agenda"
              className="rounded-3xl bg-[var(--sketch-soft)] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-extrabold text-on-surface capitalize">
                  Agenda bulan {format(parseISO(todayIso), 'MMMM yyyy', { locale: localeId })}
                </p>
                {(otherMonthDays.length > displayedMonthDays.length || showMonthAgenda) && (
                  <button
                    type="button"
                    onClick={() => setShowMonthAgenda((prev) => !prev)}
                    data-testid="calendar-month-toggle-button"
                    className="text-[12px] font-bold text-primary px-2 py-1 rounded-full hover:bg-[var(--sketch-paper)] transition-colors"
                  >
                    {showMonthAgenda ? 'Ringkas' : `Lihat semua (${otherMonthDays.length} hari)`}
                  </button>
                )}
              </div>

              {displayedMonthDays.length === 0 ? (
                <p className="text-[12px] text-on-surface-variant">
                  Tidak ada agenda mendatang tersisa di bulan ini. Ketuk “Lihat semua” untuk melihat tanggal sebelumnya.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {displayedMonthDays.map((day) =>
                    day.events.map((event) => (
                      <li key={`${day.dayIso}-${event.id}`}>
                        <button
                          type="button"
                          onClick={() => openNewCatatan(day.dayIso, event.title)}
                          data-testid="calendar-month-event-item"
                          className="w-full text-left flex items-center gap-2.5 rounded-2xl bg-[var(--sketch-paper)] px-3 py-2 shadow-[var(--elevation-card)] active:scale-[0.98] transition-transform"
                        >
                          <span className="text-[11px] font-bold text-primary whitespace-nowrap min-w-[68px]">
                            {format(parseISO(day.dayIso), 'EEE, d MMM', { locale: localeId })}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-bold text-on-surface truncate">
                              {event.title}
                            </span>
                            <span className="block text-[11px] text-on-surface-variant truncate">
                              {[
                                event.allDay ? 'Seharian' : event.startTime ?? 'Lanjut',
                                event.calendarName ?? '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </span>
                          <MaterialIcon name="edit_note" className="text-[18px] text-primary shrink-0" />
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {errorMessage && (
        <p
          role="alert"
          data-testid="calendar-card-error"
          className="rounded-2xl bg-error-container text-on-error-container px-3 py-2 m3-body-medium"
        >
          {errorMessage}
        </p>
      )}
    </section>
  );
}
