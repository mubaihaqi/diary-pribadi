import { addDays, format, parseISO } from 'date-fns';
import { META_KEYS, deleteMetaValue, getMetaValue, setMetaValue } from '../db/database';
import { getTodayIsoDate } from '../utils/tanggal';
import { GOOGLE_CALENDAR_READONLY_SCOPE, requestGoogleAccessToken } from './gisAuth';

const CALENDAR_EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

export interface CalendarEventItem {
  id: string;
  title: string;
  allDay: boolean;
  /** `HH:mm` lokal; `null` untuk acara seharian atau lanjutan dari hari sebelumnya. */
  startTime: string | null;
  endTime: string | null;
  continued: boolean;
  location: string;
}

export interface CalendarDaySchedule {
  dayIso: string;
  events: CalendarEventItem[];
}

export interface CalendarScheduleCache {
  email: string;
  fetchedAt: string;
  days: CalendarDaySchedule[];
}

export class CalendarError extends Error {
  readonly code: 'api_disabled' | 'denied' | 'network' | 'unknown';

  constructor(code: CalendarError['code'], message: string) {
    super(message);
    this.name = 'CalendarError';
    this.code = code;
  }
}

interface GoogleEventTime {
  date?: string;
  dateTime?: string;
}

interface GoogleEvent {
  id?: string;
  status?: string;
  summary?: string;
  location?: string;
  start?: GoogleEventTime;
  end?: GoogleEventTime;
}

// Token Kalender disimpan terpisah dari token Drive/Sheets agar sinkronisasi tidak terpengaruh.
let calendarToken: string | null = null;
let calendarTokenExpiresAt = 0;

export function getCalendarToken(): string | null {
  if (!calendarToken || Date.now() >= calendarTokenExpiresAt - 60_000) return null;
  return calendarToken;
}

export function clearCalendarToken(): void {
  calendarToken = null;
  calendarTokenExpiresAt = 0;
}

/** Wajib dipanggil dari aksi pengguna (tap) karena membuka pop-up izin Google. */
export async function requestCalendarAccess(loginHint?: string): Promise<string> {
  return requestGoogleAccessToken({
    prompt: '',
    loginHint,
    scope: GOOGLE_CALENDAR_READONLY_SCOPE,
    onToken: (token, expiresInSec) => {
      calendarToken = token;
      calendarTokenExpiresAt = Date.now() + expiresInSec * 1000;
    },
  });
}

function toDayIso(value: string): string {
  return value.length === 10 ? value : format(parseISO(value), 'yyyy-MM-dd');
}

export function groupEventsByDay(events: GoogleEvent[], dayIsos: string[]): CalendarDaySchedule[] {
  return dayIsos.map((dayIso) => {
    const items: CalendarEventItem[] = [];
    for (const event of events) {
      if (event.status === 'cancelled' || !event.start || !event.end) continue;
      const startRaw = event.start.dateTime ?? event.start.date;
      const endRaw = event.end.dateTime ?? event.end.date;
      if (!startRaw || !endRaw) continue;

      const allDay = !event.start.dateTime;
      const startDay = toDayIso(startRaw);
      // Tanggal akhir acara seharian bersifat eksklusif di Google Calendar.
      const endDay = toDayIso(endRaw);
      const overlaps = allDay ? startDay <= dayIso && dayIso < endDay : startDay <= dayIso && dayIso <= endDay;
      if (!overlaps) continue;
      if (!allDay && endDay === dayIso && startDay !== dayIso && format(parseISO(endRaw), 'HH:mm') === '00:00') {
        continue;
      }

      const continued = startDay !== dayIso;
      items.push({
        id: `${event.id ?? startRaw}-${dayIso}`,
        title: event.summary?.trim() || '(Tanpa judul)',
        allDay,
        startTime: !allDay && !continued ? format(parseISO(startRaw), 'HH:mm') : null,
        endTime: !allDay && endDay === dayIso ? format(parseISO(endRaw), 'HH:mm') : null,
        continued,
        location: event.location?.trim() ?? '',
      });
    }
    items.sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return (a.startTime ?? '').localeCompare(b.startTime ?? '');
    });
    return { dayIso, events: items };
  });
}

/** Ambil jadwal hari ini & besok dari kalender utama pengguna, lalu simpan cache lokal. */
export async function fetchTodayTomorrowSchedule(
  accessToken: string,
  email: string
): Promise<CalendarScheduleCache> {
  const todayIso = getTodayIsoDate();
  const tomorrowIso = getTodayIsoDate(addDays(parseISO(todayIso), 1));
  const timeMin = parseISO(todayIso).toISOString();
  const timeMax = addDays(parseISO(todayIso), 2).toISOString();

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50',
  });

  let response: Response;
  try {
    response = await fetch(`${CALENDAR_EVENTS_URL}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    throw new CalendarError('network', 'Tidak dapat terhubung ke Google Calendar. Periksa koneksi internet.');
  }

  if (!response.ok) {
    let detail = '';
    try {
      const payload = (await response.json()) as { error?: { message?: string } };
      detail = payload?.error?.message ?? '';
    } catch {
      // abaikan
    }
    if (response.status === 401) {
      clearCalendarToken();
      throw new CalendarError('denied', 'Izin Kalender kedaluwarsa. Ketuk "Muat ulang" untuk mengizinkan lagi.');
    }
    if (response.status === 403 && /has not been used|disabled/i.test(detail)) {
      throw new CalendarError(
        'api_disabled',
        'Google Calendar API belum diaktifkan di proyek Google Cloud aplikasi ini.'
      );
    }
    if (response.status === 403) {
      clearCalendarToken();
      throw new CalendarError('denied', 'Akses Kalender tidak diizinkan. Centang izin Kalender saat diminta.');
    }
    throw new CalendarError('unknown', detail || `Gagal memuat jadwal (${response.status}).`);
  }

  const data = (await response.json()) as { items?: GoogleEvent[] };
  const cache: CalendarScheduleCache = {
    email,
    fetchedAt: new Date().toISOString(),
    days: groupEventsByDay(data.items ?? [], [todayIso, tomorrowIso]),
  };
  await setMetaValue(META_KEYS.CALENDAR_CACHE, JSON.stringify(cache));
  return cache;
}

/** Cache hanya dipakai bila milik akun yang sama dan masih untuk hari ini. */
export async function readScheduleCache(email: string): Promise<CalendarScheduleCache | null> {
  const raw = await getMetaValue(META_KEYS.CALENDAR_CACHE);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CalendarScheduleCache;
    if (parsed.email !== email || parsed.days?.[0]?.dayIso !== getTodayIsoDate()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function hasCalendarBeenEnabled(): Promise<boolean> {
  return (await getMetaValue(META_KEYS.CALENDAR_ENABLED)) === 'true';
}

export async function markCalendarEnabled(): Promise<void> {
  await setMetaValue(META_KEYS.CALENDAR_ENABLED, 'true');
}

export async function clearCalendarData(): Promise<void> {
  clearCalendarToken();
  await Promise.all([
    deleteMetaValue(META_KEYS.CALENDAR_CACHE),
    deleteMetaValue(META_KEYS.CALENDAR_ENABLED),
  ]);
}
