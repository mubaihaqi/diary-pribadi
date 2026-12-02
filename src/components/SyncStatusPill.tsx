import { useAppStore } from '../stores/useAppStore';
import { MaterialIcon } from './MaterialIcon';

interface SyncStatusPillProps {
  compact?: boolean;
}

export function SyncStatusPill({ compact = false }: SyncStatusPillProps) {
  const syncStatus = useAppStore((s) => s.syncStatus);
  const outboxCount = useAppStore((s) => s.outboxCount);
  const isOnline = useAppStore((s) => s.isOnline);
  const setSyncDialogOpen = useAppStore((s) => s.setSyncDialogOpen);

  const visual = (() => {
    if (!isOnline) {
      return {
        icon: 'cloud_off',
        color: 'text-warn',
        label: outboxCount > 0 ? `Antrean (${outboxCount})` : 'Offline',
      };
    }

    switch (syncStatus) {
      case 'tersinkron':
        return { icon: 'cloud_done', color: 'text-ok', label: 'Tersinkron' };
      case 'menyinkron':
        return { icon: 'sync', color: 'text-primary', label: 'Menyinkron…' };
      case 'menunggu':
        return {
          icon: 'schedule',
          color: 'text-warn',
          label: outboxCount > 0 ? `Menunggu (${outboxCount})` : 'Menunggu',
        };
      case 'perlu-login':
        return { icon: 'key_off', color: 'text-warn', label: 'Perlu login' };
      case 'gagal':
        return { icon: 'cloud_alert', color: 'text-fail', label: 'Gagal' };
      default:
        return { icon: 'smartphone', color: 'text-on-surface-variant', label: 'Lokal' };
    }
  })();

  return (
    <button
      type="button"
      onClick={() => setSyncDialogOpen(true)}
      aria-label={`Status sinkronisasi: ${visual.label}. Ketuk untuk rincian.`}
      data-testid="sync-status-pill-button"
      className="min-h-[48px] px-0.5 flex items-center justify-center rounded-full shrink-0 m3-state"
    >
      <span
        className={`h-9 ${compact ? 'px-2.5 tablet:px-3' : 'px-3'} rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] inline-flex items-center gap-1.5 whitespace-nowrap m3-label-medium ${visual.color}`}
      >
        <MaterialIcon
          name={visual.icon}
          className={`text-[16px] shrink-0 ${syncStatus === 'menyinkron' ? 'animate-spin' : ''}`}
        />
        <span className={compact ? 'hidden tablet:inline' : 'leading-none'}>{visual.label}</span>
      </span>
    </button>
  );
}
