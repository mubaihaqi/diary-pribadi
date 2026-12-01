import { format, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

export function dapatkanSapaan(tanggal: Date = new Date()): string {
  const jam = tanggal.getHours();
  if (jam >= 4 && jam < 11) return 'Selamat pagi';
  if (jam >= 11 && jam < 15) return 'Selamat siang';
  if (jam >= 15 && jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function formatTanggalLengkap(tanggal: Date = new Date()): string {
  return format(tanggal, 'EEEE, d MMMM yyyy', { locale: localeId });
}

export function getTodayIsoDate(tanggal: Date = new Date()): string {
  return format(tanggal, 'yyyy-MM-dd');
}

export function formatTanggalCatatan(isoDate: string): string {
  try {
    const parsed = parseISO(isoDate);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return format(parsed, 'd MMM yyyy', { locale: localeId });
  } catch {
    return isoDate;
  }
}

export function formatTanggalCatatanLengkap(isoDate: string): string {
  try {
    const parsed = parseISO(isoDate);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return format(parsed, 'EEEE, d MMMM yyyy', { locale: localeId });
  } catch {
    return isoDate;
  }
}
