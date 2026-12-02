import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { useState } from 'react';
import { useAppStore } from '../stores/useAppStore';
import { MaterialIcon } from './MaterialIcon';

interface SyncStatusDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SyncStatusDialog({ open, onClose }: SyncStatusDialogProps) {
  const googleConnected = useAppStore((s) => s.googleConnected);
  const googleEmail = useAppStore((s) => s.googleEmail);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const syncMessage = useAppStore((s) => s.syncMessage);
  const outboxCount = useAppStore((s) => s.outboxCount);
  const lastSyncAt = useAppStore((s) => s.lastSyncAt);
  const isOnline = useAppStore((s) => s.isOnline);
  const connectGoogleAccount = useAppStore((s) => s.connectGoogleAccount);
  const refreshGoogleSessionAndSync = useAppStore((s) => s.refreshGoogleSessionAndSync);
  const syncNow = useAppStore((s) => s.syncNow);

  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!open) return null;

  const formattedLastSync = (() => {
    if (!lastSyncAt) return 'Belum pernah';
    try {
      return format(new Date(lastSyncAt), 'd MMM yyyy, HH:mm', { locale: localeId });
    } catch {
      return lastSyncAt;
    }
  })();

  const statusVisual = (() => {
    switch (syncStatus) {
      case 'tersinkron':
        return { icon: 'cloud_done', color: 'text-ok', label: 'Tersinkron' };
      case 'menyinkron':
        return { icon: 'sync', color: 'text-primary', label: 'Sedang menyinkron…' };
      case 'menunggu':
        return { icon: 'schedule', color: 'text-warn', label: `Menunggu (${outboxCount} antrean)` };
      case 'perlu-login':
        return { icon: 'key_off', color: 'text-warn', label: 'Sesi Google perlu diperbarui' };
      case 'gagal':
        return { icon: 'cloud_alert', color: 'text-fail', label: 'Sinkronisasi gagal' };
      default:
        return { icon: 'smartphone', color: 'text-on-surface-variant', label: 'Mode lokal' };
    }
  })();

  const handleAction = async () => {
    setActionError(null);
    setIsBusy(true);
    try {
      if (!googleConnected) {
        await connectGoogleAccount();
      } else if (syncStatus === 'perlu-login') {
        await refreshGoogleSessionAndSync();
      } else {
        await syncNow({ manual: true });
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memproses permintaan Google.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-scrim/30 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-dialog-title"
    >
      <div className="sketch-dialog w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-[var(--sketch-paper)] text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
        <div className="flex items-center gap-3">
          <span className={`w-11 h-11 rounded-2xl bg-surface-container flex items-center justify-center ${statusVisual.color}`}>
            <MaterialIcon name={statusVisual.icon} />
          </span>
          <div>
            <h2 id="sync-dialog-title" className="m3-title-large font-semibold">
              Status Sinkronisasi
            </h2>
            <p className={`m3-label-medium ${statusVisual.color}`}>{statusVisual.label}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-surface-container p-4 space-y-2 m3-body-medium">
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-variant">Akun Google</span>
            <span className="text-on-surface text-right truncate max-w-[190px]">
              {googleConnected ? googleEmail || 'Terhubung' : 'Belum terhubung'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-variant">Antrean lokal</span>
            <span className="text-on-surface">{outboxCount} perubahan</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-variant">Sinkron terakhir</span>
            <span className="text-on-surface">{formattedLastSync}</span>
          </div>
        </div>

        {syncMessage && (
          <p className="m3-body-medium text-on-surface-variant">{syncMessage}</p>
        )}

        {actionError && (
          <p className="m3-body-medium text-error" role="alert">
            {actionError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            data-testid="sync-dialog-close-button"
            className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={isBusy || !isOnline}
            onClick={() => void handleAction()}
            data-testid="sync-dialog-action-button"
            className="m3-label-large bg-primary text-on-primary px-5 h-12 rounded-full m3-state disabled:opacity-45"
          >
            {isBusy
              ? 'Memproses…'
              : !googleConnected
                ? 'Masuk dengan Google'
                : syncStatus === 'perlu-login'
                  ? 'Perbarui sesi Google'
                  : 'Sinkron sekarang'}
          </button>
        </div>
      </div>
    </div>
  );
}
