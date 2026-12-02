import { describe, expect, it } from 'vitest';
import { groupEventsByDay } from './calendarService';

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
