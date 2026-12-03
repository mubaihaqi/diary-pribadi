import {
  addDays,
  addMonths,
  eachDayOfInterval,
  format,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { META_KEYS, deleteMetaValue, getMetaValue, setMetaValue } from '../db/database';
import { getTodayIsoDate } from '../utils/tanggal';
import {
  getActiveAccessToken,
  GOOGLE_CALENDAR_READONLY_SCOPE,
  hasActiveCalendarScope,
  requestGoogleAccessToken,
} from './gisAuth';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';
const CALENDAR_LIST_URL = `${CALENDAR_API_BASE}/users/me/calendarList`;

export interface CalendarEventItem {
  id: string;
  title: string;
  allDay: boolean;
  /** `HH:mm` lokal; `null` untuk acara seharian atau lanjutan dari hari sebelumnya. */
  startTime: string | null;
  endTime: string | null;
  continued: boolean;
  location: string;
  /** Nama kalender sumber bila berasal dari kalender sekunder/kustom. */
  calendarName?: string;
}

export interface CalendarDaySchedule {
  dayIso: string;
  events: CalendarEventItem[];
}

export interface CalendarScheduleCache {
  email: string;
  fetchedAt: string;
  monthIso?: string;
  calendarsCount?: number;
  days: CalendarDaySchedule[];
  /** Semua hari di bulan aktif yang memiliki acara (termasuk agenda setelah besok / awal bulan). */
  monthDays?: CalendarDaySchedule[];
}

export class CalendarError extends Error {
  readonly code: 'api_disabled' | 'denied' | 'network' | 'unknown';

  constructor(code: CalendarError['code'], message: string) {
    super(message);
    this.name = 'CalendarError';
    this.code = code;
  }
}

export interface GoogleCalendarListEntry {
  id?: string;
  summary?: string;
  primary?: boolean;
  selected?: boolean;
  hidden?: boolean;
  deleted?: boolean;
  accessRole?: string;
}

export interface ActiveCalendarInfo {
  id: string;
  summary: string;
  primary: boolean;
}

interface GoogleEventTime {
  date?: string;
  dateTime?: string;
}

export interface GoogleEvent {
  id?: string;
  status?: string;
  summary?: string;
  location?: string;
  start?: GoogleEventTime;
  end?: GoogleEventTime;
  calendarName?: string;
}

// Token Kalender terpisah (dipakai bila pengguna memberi izin Kalender secara terpisah).
let calendarToken: string | null = null;
let calendarTokenExpiresAt = 0;

export function getCalendarToken(): string | null {
  if (!calendarToken || Date.now() >= calendarTokenExpiresAt - 60_000) return null;
  return calendarToken;
}

/** Mengambil token Kalender dari cache kalender atau token utama bila scope calendar.readonly sudah aktif. */
export function getUsableCalendarToken(): string | null {
  return getCalendarToken() ?? (hasActiveCalendarScope() ? getActiveAccessToken() : null);
}

export function clearCalendarToken(): void {
  calendarToken = null;
  calendarTokenExpiresAt = 0;
}

/** Wajib dipanggil dari aksi pengguna (tap) karena membuka pop-up izin Google. */
export async function requestCalendarAccess(loginHint?: string): Promise<string> {
  return requestGoogleAccessToken({
    prompt: 'consent',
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

/** Memilih daftar kalender aktif (kalender utama + kalender sekunder/kustom yang ditampilkan). */
export function selectActiveCalendars(items: readonly GoogleCalendarListEntry[]): ActiveCalendarInfo[] {
  const seen = new Set<string>();
  const picked: ActiveCalendarInfo[] = [];

  for (const item of items) {
    const id = item.id?.trim();
    if (!id || seen.has(id)) continue;
    if (item.deleted || item.hidden) continue;
    // Kalender sekunder yang tidak dicentang user (`selected === false`) tetap dilewati kecuali utama.
    if (item.selected === false && !item.primary) continue;

    seen.add(id);
    picked.push({
      id,
      summary: item.summary?.trim() || (item.primary ? 'Kalender Utama' : id),
      primary: Boolean(item.primary),
    });
  }

  picked.sort((a, b) => Number(b.primary) - Number(a.primary));
  if (picked.length === 0) {
    return [{ id: 'primary', summary: 'Kalender Utama', primary: true }];
  }
  return picked;
}

/** Menghitung rentang waktu fetch (timeMin & timeMax) agar mencakup bulan aktif penuh + hari ini/besok. */
export function computeCalendarFetchRange(todayIso: string): {
  monthIso: string;
  timeMin: string;
  timeMax: string;
  monthDayIsos: string[];
  todayIso: string;
  tomorrowIso: string;
} {
  const todayDate = parseISO(todayIso);
  const tomorrowDate = addDays(todayDate, 1);
  const tomorrowIso = getTodayIsoDate(tomorrowDate);
  const tomorrowEnd = addDays(todayDate, 2);

  const monthStart = startOfMonth(todayDate);
  const nextMonthStart = startOfMonth(addMonths(monthStart, 1));
  const rangeEndExclusive =
    nextMonthStart.getTime() > tomorrowEnd.getTime() ? nextMonthStart : tomorrowEnd;

  const lastIncludedDay = addDays(rangeEndExclusive, -1);
  const monthDayIsos = eachDayOfInterval({ start: monthStart, end: lastIncludedDay }).map((d) =>
    format(d, 'yyyy-MM-dd')
  );

  return {
    monthIso: format(monthStart, 'yyyy-MM'),
    timeMin: monthStart.toISOString(),
    timeMax: rangeEndExclusive.toISOString(),
    monthDayIsos,
    todayIso,
    tomorrowIso,
  };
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
        ...(event.calendarName ? { calendarName: event.calendarName } : {}),
      });
    }
    items.sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return (a.startTime ?? '').localeCompare(b.startTime ?? '');
    });
    return { dayIso, events: items };
  });
}

async function calendarFetchJson<T>(url: string, accessToken: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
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
      throw new CalendarError(
        'denied',
        'Akses Kalender tidak diizinkan (scope calendar.readonly belum diberikan). Ketuk muat ulang untuk menyetujui izin Kalender.'
      );
    }
    throw new CalendarError('unknown', detail || `Gagal memuat jadwal (${response.status}).`);
  }

  return (await response.json()) as T;
}

/** Mengambil seluruh daftar kalender aktif milik pengguna melalui calendarList.list. */
export async function fetchActiveCalendars(accessToken: string): Promise<ActiveCalendarInfo[]> {
  const entries: GoogleCalendarListEntry[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 5; page += 1) {
    const params = new URLSearchParams({
      minAccessRole: 'reader',
      showHidden: 'false',
      maxResults: '100',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const data = await calendarFetchJson<{
      items?: GoogleCalendarListEntry[];
      nextPageToken?: string;
    }>(`${CALENDAR_LIST_URL}?${params.toString()}`, accessToken);

    if (Array.isArray(data.items)) {
      entries.push(...data.items);
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  return selectActiveCalendars(entries);
}

async function fetchEventsForCalendar(
  accessToken: string,
  calendar: ActiveCalendarInfo,
  range: { timeMin: string; timeMax: string }
): Promise<GoogleEvent[]> {
  const collected: GoogleEvent[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 5; page += 1) {
    const params = new URLSearchParams({
      timeMin: range.timeMin,
      timeMax: range.timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const url = `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendar.id)}/events?${params.toString()}`;
    const data = await calendarFetchJson<{
      items?: GoogleEvent[];
      nextPageToken?: string;
    }>(url, accessToken);

    for (const ev of data.items ?? []) {
      collected.push({
        ...ev,
        calendarName: calendar.primary ? undefined : calendar.summary,
      });
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  return collected;
}

/** Ambil jadwal bulan aktif (serta hari ini & besok) dari seluruh kalender aktif pengguna. */
export async function fetchTodayTomorrowSchedule(
  accessToken: string,
  email: string
): Promise<CalendarScheduleCache> {
  const todayIso = getTodayIsoDate();
  const range = computeCalendarFetchRange(todayIso);

  const calendars = await fetchActiveCalendars(accessToken);
  const results = await Promise.allSettled(
    calendars.map((cal) => fetchEventsForCalendar(accessToken, cal, range))
  );

  const allEvents: GoogleEvent[] = [];
  const seenKeys = new Set<string>();
  let authOrApiError: CalendarError | null = null;
  let firstError: unknown = null;
  let successCount = 0;

  results.forEach((res, idx) => {
    const cal = calendars[idx];
    if (res.status === 'fulfilled') {
      successCount += 1;
      for (const ev of res.value) {
        const startKey = ev.start?.dateTime ?? ev.start?.date ?? '';
        const dedupKey = `${cal.id}::${ev.id ?? ''}::${startKey}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        allEvents.push(ev);
      }
      return;
    }

    if (!firstError) firstError = res.reason;
    if (
      res.reason instanceof CalendarError &&
      (res.reason.code === 'api_disabled' || res.reason.code === 'denied')
    ) {
      authOrApiError = res.reason;
    }
  });

  if (authOrApiError) throw authOrApiError;
  if (successCount === 0 && firstError) throw firstError;

  const groupedAll = groupEventsByDay(allEvents, range.monthDayIsos);
  const byDay = new Map(groupedAll.map((d) => [d.dayIso, d]));

  const days: CalendarDaySchedule[] = [
    byDay.get(range.todayIso) ?? { dayIso: range.todayIso, events: [] },
    byDay.get(range.tomorrowIso) ?? { dayIso: range.tomorrowIso, events: [] },
  ];
  const monthDays = groupedAll.filter((d) => d.events.length > 0);

  const cache: CalendarScheduleCache = {
    email,
    fetchedAt: new Date().toISOString(),
    monthIso: range.monthIso,
    calendarsCount: calendars.length,
    days,
    monthDays,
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
