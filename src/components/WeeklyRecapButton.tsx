import { useState } from 'react';
import { getActiveAccessToken, requestGoogleAccessToken } from '../google/gisAuth';
import { writeWeeklyRecapSheet } from '../google/driveSheetsService';
import { useAppStore } from '../stores/useAppStore';
import { buildWeeklyRecap } from '../utils/rekapMood';
import { MaterialIcon } from './MaterialIcon';

/** Tombol manual (Profil) untuk menulis tab `rekap_mingguan` di Google Sheet aplikasi. */
export function WeeklyRecapButton() {
  const catatanList = useAppStore((s) => s.catatanList);
  const spreadsheetId = useAppStore((s) => s.spreadsheetId);
  const googleEmail = useAppStore((s) => s.googleEmail);
  const isOnline = useAppStore((s) => s.isOnline);
  const showSnackbar = useAppStore((s) => s.showSnackbar);
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    if (!spreadsheetId) {
      showSnackbar('Spreadsheet belum siap. Sinkronkan dulu, lalu coba lagi.');
      return;
    }
    setBusy(true);
    try {
      const token =
        getActiveAccessToken() ?? (await requestGoogleAccessToken({ prompt: '', loginHint: googleEmail || undefined }));
      const rows = buildWeeklyRecap(catatanList);
      await writeWeeklyRecapSheet(token, spreadsheetId, rows);
      showSnackbar(`Rekap mingguan diperbarui (${rows.length - 1} minggu) di tab "rekap_mingguan".`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Gagal memperbarui rekap mingguan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={busy || !isOnline}
      title="Perbarui rekap mingguan di Google Sheets"
      aria-label={busy ? 'Memperbarui rekap mingguan' : 'Perbarui rekap mingguan'}
      data-testid="profile-weekly-recap-button"
      className="h-8 px-2.5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[11px] font-bold inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap m3-state disabled:opacity-45"
    >
      <MaterialIcon name={busy ? 'sync' : 'table_chart'} className={`text-[14px] text-primary ${busy ? 'animate-spin' : ''}`} />
      <span>{busy ? 'Memuat…' : 'Perbarui'}</span>
    </button>
  );
}
