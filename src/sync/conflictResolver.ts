import type { CatatanRecord } from '../db/database';

export type ConflictAction =
  | 'noop'
  | 'pull-remote'
  | 'push-local'
  | 'conflict-local-wins'
  | 'conflict-remote-wins';

export interface ConflictResolutionResult {
  action: ConflictAction;
  winningRecord: CatatanRecord;
  conflictCopy: CatatanRecord | null;
}

export function computeNextRetryTimestamp(percobaan: number, now: number = Date.now()): number {
  const cappedExponent = Math.min(8, Math.max(0, percobaan));
  const delayMs = Math.min(5 * 60_000, 2_000 * 2 ** cappedExponent);
  return now + delayMs;
}

function arraysEqual(a: readonly string[] = [], b: readonly string[] = []): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function hasMeaningfulDifference(a: CatatanRecord, b: CatatanRecord): boolean {
  return (
    a.judul !== b.judul ||
    a.kontenHtml !== b.kontenHtml ||
    a.tanggal !== b.tanggal ||
    a.kategori !== b.kategori ||
    a.font !== b.font ||
    (a.mood ?? null) !== (b.mood ?? null) ||
    (a.warna ?? null) !== (b.warna ?? null) ||
    a.koleksiId !== b.koleksiId ||
    (a.temaLatar ?? null) !== (b.temaLatar ?? null) ||
    (a.teksturKertas ?? null) !== (b.teksturKertas ?? null) ||
    !arraysEqual(a.lampiranIds ?? [], b.lampiranIds ?? []) ||
    a.isDeleted !== b.isDeleted ||
    a.statusCatatan !== b.statusCatatan
  );
}

/** Catatan yang sudah dibuang permanen — isinya dikosongkan dan tidak dapat dipulihkan. */
export function isDiscardedNote(note: CatatanRecord): boolean {
  return note.statusCatatan === 'dibuang';
}

export function buildConflictCopy(
  losingRecord: CatatanRecord,
  newId: string,
  nowIso: string = new Date().toISOString()
): CatatanRecord {
  const baseTitle = losingRecord.judul.trim() || 'Tanpa judul';
  const conflictTitle = baseTitle.startsWith('[Salinan konflik]')
    ? baseTitle
    : `[Salinan konflik] ${baseTitle}`;

  return {
    ...losingRecord,
    id: newId,
    judul: conflictTitle,
    isDeleted: false,
    deletedAt: null,
    statusCatatan: 'aktif',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function resolveNoteConflict(params: {
  local: CatatanRecord | undefined;
  remote: CatatanRecord;
  hasPendingLocalOutbox: boolean;
  lastSyncedUpdatedAt?: string;
  conflictCopyId: string;
  nowIso?: string;
}): ConflictResolutionResult {
  const { local, remote, hasPendingLocalOutbox, lastSyncedUpdatedAt, conflictCopyId, nowIso } =
    params;

  if (!local) {
    return {
      action: 'pull-remote',
      winningRecord: remote,
      conflictCopy: null,
    };
  }

  // Catatan yang sudah dibuang permanen: status `dibuang` bersifat final di kedua sisi.
  // Tidak perlu membuat salinan konflik — cukup terima remote bila remote belum discarded.
  if (isDiscardedNote(local) && isDiscardedNote(remote)) {
    return {
      action: 'noop',
      winningRecord: local,
      conflictCopy: null,
    };
  }

  if (isDiscardedNote(local)) {
    return {
      action: 'push-local',
      winningRecord: local,
      conflictCopy: null,
    };
  }

  if (isDiscardedNote(remote)) {
    return {
      action: 'pull-remote',
      winningRecord: remote,
      conflictCopy: null,
    };
  }

  if (!hasPendingLocalOutbox) {
    if (remote.updatedAt > local.updatedAt) {
      return {
        action: 'pull-remote',
        winningRecord: remote,
        conflictCopy: null,
      };
    }
    if (local.updatedAt > remote.updatedAt && hasMeaningfulDifference(local, remote)) {
      return {
        action: 'push-local',
        winningRecord: local,
        conflictCopy: null,
      };
    }
    return {
      action: 'noop',
      winningRecord: local,
      conflictCopy: null,
    };
  }

  // Ada perubahan lokal yang belum tersinkron (outbox pending)
  const remoteChangedSinceLastSync =
    !lastSyncedUpdatedAt || remote.updatedAt !== lastSyncedUpdatedAt;

  if (!remoteChangedSinceLastSync) {
    return {
      action: 'push-local',
      winningRecord: local,
      conflictCopy: null,
    };
  }

  if (!hasMeaningfulDifference(local, remote)) {
    return {
      action: 'push-local',
      winningRecord: local,
      conflictCopy: null,
    };
  }

  if (local.updatedAt >= remote.updatedAt) {
    return {
      action: 'conflict-local-wins',
      winningRecord: local,
      conflictCopy: buildConflictCopy(remote, conflictCopyId, nowIso),
    };
  }

  return {
    action: 'conflict-remote-wins',
    winningRecord: remote,
    conflictCopy: buildConflictCopy(local, conflictCopyId, nowIso),
  };
}
