import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeCalendarFetchRange,
  fetchTodayTomorrowSchedule,
  groupEventsByDay,
  selectActiveCalendars,
} from './calendarService';

const DAYS = ['2026-12-02', '2026-12-03'];

describe('groupEventsByDay', () => {
  it('memisahkan acara hari ini dan besok, urut seharian lalu jam', () => {
    const result = groupEventsByDay(
      [
        { id: 'b', summary: 'Rapat', start: { dateTime: '2026-12-02T14:00:00' }, end: { dateTime: '2026-12-02T15:00:00' } },
        { id: 'a', summary: 'Sarapan', start: { dateTime: '2026-12-02T08:30:00' }, end: { dateTime: '2026-12-02T09:00:00' } },
        { id: 'c', summary: 'Libur', start: { date: '2026-12-02' }, end: { date: '2026-12-03' } },
        { id: 'd', summary: 'Yoga', start: { dateTime: '2026-12-03T07:00:00' }, end: { dateTime: '2026-12-03T08:00:00' } },
      ],
      DAYS
    );
    expect(result[0].events.map((e) => e.title)).toEqual(['Libur', 'Sarapan', 'Rapat']);
    expect(result[0].events[1]).toMatchObject({ startTime: '08:30', endTime: '09:00', allDay: false });
    expect(result[1].events.map((e) => e.title)).toEqual(['Yoga']);
  });

  it('acara seharian 2 hari muncul di kedua hari; yang dibatalkan diabaikan', () => {
    const result = groupEventsByDay(
      [
        { id: 'x', summary: 'Liburan', start: { date: '2026-12-02' }, end: { date: '2026-12-04' } },
        { id: 'y', status: 'cancelled', summary: 'Batal', start: { dateTime: '2026-12-02T10:00:00' }, end: { dateTime: '2026-12-02T11:00:00' } },
      ],
      DAYS
    );
    expect(result[0].events.map((e) => e.title)).toEqual(['Liburan']);
    expect(result[1].events.map((e) => e.title)).toEqual(['Liburan']);
  });

  it('acara lintas tengah malam ditandai lanjutan di hari berikutnya', () => {
    const result = groupEventsByDay(
      [{ id: 'n', summary: 'Shift malam', start: { dateTime: '2026-12-02T22:00:00' }, end: { dateTime: '2026-12-03T02:00:00' } }],
      DAYS
    );
    expect(result[0].events[0]).toMatchObject({ startTime: '22:00', endTime: null, continued: false });
    expect(result[1].events[0]).toMatchObject({ startTime: null, endTime: '02:00', continued: true });
  });
});

describe('selectActiveCalendars & computeCalendarFetchRange', () => {
  it('menyaring kalender utama dan sekunder aktif serta membuang kalender tersembunyi/nonaktif', () => {
    const picked = selectActiveCalendars([
      { id: 'sekunder-kerja', summary: 'Kerja', selected: true },
      { id: 'user@gmail.com', summary: 'Pribadi', primary: true, selected: true },
      { id: 'hidden-cal', summary: 'Tersembunyi', hidden: true, selected: true },
      { id: 'unchecked-cal', summary: 'Tidak dicentang', selected: false },
      { id: 'deleted-cal', summary: 'Dihapus', deleted: true, selected: true },
    ]);

    expect(picked.map((c) => c.id)).toEqual(['user@gmail.com', 'sekunder-kerja']);
    expect(picked[0].primary).toBe(true);
    expect(selectActiveCalendars([])[0].id).toBe('primary');
  });

  it('menghitung rentang timeMin dan timeMax mencakup penuh bulan aktif (Desember 2026)', () => {
    const range = computeCalendarFetchRange('2026-12-03');
    expect(range.monthIso).toBe('2026-12');
    expect(range.todayIso).toBe('2026-12-03');
    expect(range.tomorrowIso).toBe('2026-12-04');
    expect(range.monthDayIsos[0]).toBe('2026-12-01');
    expect(range.monthDayIsos[range.monthDayIsos.length - 1]).toBe('2026-12-31');
    expect(new Date(range.timeMin).getTime()).toBeLessThanOrEqual(new Date('2026-12-01T00:00:00').getTime());
    expect(new Date(range.timeMax).getTime()).toBeGreaterThanOrEqual(new Date('2026-12-31T23:59:59').getTime());
  });
});

describe('fetchTodayTomorrowSchedule multi-kalender', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mengambil kalender dari calendarList.list dan menggabungkan event bulan aktif', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T09:00:00'));

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/users/me/calendarList')) {
        return new Response(
          JSON.stringify({
            items: [
              { id: 'aku@gmail.com', summary: 'Pribadi', primary: true, selected: true },
              { id: 'kerja@group.calendar.google.com', summary: 'Jadwal Kerja', selected: true },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes(encodeURIComponent('aku@gmail.com'))) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'ev-1',
                summary: 'Makan siang',
                start: { dateTime: '2026-12-03T12:00:00' },
                end: { dateTime: '2026-12-03T13:00:00' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes(encodeURIComponent('kerja@group.calendar.google.com'))) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'ev-2',
                summary: 'Presentasi Akhir Bulan',
                start: { dateTime: '2026-12-20T10:00:00' },
                end: { dateTime: '2026-12-20T11:30:00' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });

    vi.stubGlobal('fetch', mockFetch);
    const dbMod = await import('../db/database');
    vi.spyOn(dbMod, 'setMetaValue').mockResolvedValue(undefined);

    const schedule = await fetchTodayTomorrowSchedule('fake-token', 'aku@gmail.com');

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/users/me/calendarList'),
      expect.any(Object)
    );
    expect(schedule.calendarsCount).toBe(2);
    expect(schedule.days[0].events.map((e) => e.title)).toEqual(['Makan siang']);
    expect(schedule.monthDays?.find((d) => d.dayIso === '2026-12-20')?.events[0]).toMatchObject({
      title: 'Presentasi Akhir Bulan',
      calendarName: 'Jadwal Kerja',
    });
  });
});
