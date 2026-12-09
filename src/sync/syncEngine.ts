import {
  loadKoleksiState,
  mergeKoleksiState,
  parseKoleksiState,
  persistKoleksiState,
  serializeKoleksiState,
} from '../db/koleksiRepo';
import { createCatatanId, CatatanSchema } from '../db/catatanRepo';
import {
  db,
  getMetaValue,
  META_KEYS,
  setMetaValue,
  type CatatanRecord,
  type MediaRecord,
  type OutboxRecord,
  type PoinRecord,
} from '../db/database';
import {
  ensureDriveAndSpreadsheetWorkspace,
  fetchGoogleUserProfile,
  GoogleApiError,
  readAllMediaRows,
  readAllNoteRows,
  readAllPoinRows,
  readAllSettingsRows,
  trashDriveFiles,
  uploadMediaFileToDrive,
  upsertMediaRow,
  upsertNoteRow,
  upsertPoinRow,
  upsertSettingRow,
  type DriveWorkspaceIds,
} from '../google/driveSheetsService';
import { clearActiveAccessToken, getActiveAccessToken } from '../google/gisAuth';
import { gabungPoinRecord, pilihMulaiPadaTerawal } from '../utils/bakuLogika';
import { extractPlainText, sanitizeCatatanHtml } from '../utils/catatanHelpers';
import {
  computeNextRetryTimestamp,
  isDiscardedNote,
  resolveNoteConflict,
} from './conflictResolver';

export type SyncHealthStatus =
  | 'lokal'
  | 'tersinkron'
  | 'menyinkron'
  | 'menunggu'
  | 'perlu-login'
  | 'gagal';

export interface SyncRunResult {
  status: SyncHealthStatus;
  message: string;
  pulledCount: number;
  pushedCount: number;
  conflictCount: number;
  pendingOutboxCount: number;
  syncedPinHash?: string;
  spreadsheetId?: string;
}

const KOLEKSI_SETTING_KEY = 'koleksi_list';

let inFlightSync: Promise<SyncRunResult> | null = null;

async function readSyncedNoteVersions(): Promise<Record<string, string>> {
  const raw = await getMetaValue(META_KEYS.SYNCED_NOTE_VERSIONS);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

async function writeSyncedNoteVersions(versions: Record<string, string>): Promise<void> {
  await setMetaValue(META_KEYS.SYNCED_NOTE_VERSIONS, JSON.stringify(versions));
}

async function getCachedWorkspaceIds(): Promise<Partial<DriveWorkspaceIds>> {
  const [rootFolderId, fotoFolderId, audioFolderId, profilFolderId, spreadsheetId] =
    await Promise.all([
      getMetaValue(META_KEYS.DRIVE_ROOT_FOLDER_ID),
      getMetaValue(META_KEYS.DRIVE_FOTO_FOLDER_ID),
      getMetaValue(META_KEYS.DRIVE_AUDIO_FOLDER_ID),
      getMetaValue(META_KEYS.DRIVE_PROFIL_FOLDER_ID),
      getMetaValue(META_KEYS.SHEETS_SPREADSHEET_ID),
    ]);

  return {
    rootFolderId: rootFolderId ?? undefined,
    fotoFolderId: fotoFolderId ?? undefined,
    audioFolderId: audioFolderId ?? undefined,
    profilFolderId: profilFolderId ?? undefined,
    spreadsheetId: spreadsheetId ?? undefined,
  };
}

async function saveWorkspaceIdsToMeta(ids: DriveWorkspaceIds): Promise<void> {
  await Promise.all([
    setMetaValue(META_KEYS.DRIVE_ROOT_FOLDER_ID, ids.rootFolderId),
    setMetaValue(META_KEYS.DRIVE_FOTO_FOLDER_ID, ids.fotoFolderId),
    setMetaValue(META_KEYS.DRIVE_AUDIO_FOLDER_ID, ids.audioFolderId),
    setMetaValue(META_KEYS.DRIVE_PROFIL_FOLDER_ID, ids.profilFolderId),
    setMetaValue(META_KEYS.SHEETS_SPREADSHEET_ID, ids.spreadsheetId),
  ]);
}

function sanitizeRemoteCatatan(remote: CatatanRecord): CatatanRecord {
  const cleanHtml = sanitizeCatatanHtml(remote.kontenHtml);
  const plain = remote.teksPolos || extractPlainText(cleanHtml);
  return CatatanSchema.parse({
    ...remote,
    kontenHtml: cleanHtml,
    teksPolos: plain,
  });
}

async function enqueueOutboxRecord(
  entitas: OutboxRecord['entitas'],
  entitasId: string,
  aksi: OutboxRecord['aksi'],
  payload: unknown
): Promise<void> {
  const existing = await db.outbox.where('entitasId').equals(entitasId).toArray();
  const staleIds = existing.filter((x) => x.entitas === entitas).map((x) => x.id);
  if (staleIds.length > 0) {
    await db.outbox.bulkDelete(staleIds);
  }

  await db.outbox.put({
    id: createCatatanId(),
    entitas,
    entitasId,
    aksi,
    payloadJson: JSON.stringify(payload),
    percobaan: 0,
    berikutnyaPada: Date.now(),
    createdAt: new Date().toISOString(),
  });
}

export async function initializeGoogleConnection(accessToken: string): Promise<{
  email: string;
  name: string;
  photoUrl: string;
  workspace: DriveWorkspaceIds;
  remotePinHash: string | null;
}> {
  const [profile, cachedIds] = await Promise.all([
    fetchGoogleUserProfile(accessToken),
    getCachedWorkspaceIds(),
  ]);

  const workspace = await ensureDriveAndSpreadsheetWorkspace(accessToken, cachedIds);
  await saveWorkspaceIdsToMeta(workspace);

  await Promise.all([
    setMetaValue(META_KEYS.GOOGLE_CONNECTED, 'true'),
    setMetaValue(META_KEYS.GOOGLE_EMAIL, profile.email),
    setMetaValue(META_KEYS.GOOGLE_NAME, profile.name),
    setMetaValue(META_KEYS.GOOGLE_PHOTO_URL, profile.photoUrl),
  ]);

  const settingsRows = await readAllSettingsRows(accessToken, workspace.spreadsheetId);
  const remotePinHash = settingsRows.get('pin_hash')?.value?.trim() || null;

  return {
    email: profile.email,
    name: profile.name,
    photoUrl: profile.photoUrl,
    workspace,
    remotePinHash,
  };
}

export async function enqueueSettingSync(key: string, value: string): Promise<void> {
  await enqueueOutboxRecord('settings', key, 'upsert', { key, value });
}

export async function pushPinHashToRemoteSettings(
  accessToken: string,
  pinHash: string
): Promise<void> {
  const cachedIds = await getCachedWorkspaceIds();
  const workspace = await ensureDriveAndSpreadsheetWorkspace(accessToken, cachedIds);
  await saveWorkspaceIdsToMeta(workspace);

  const settingsRows = await readAllSettingsRows(accessToken, workspace.spreadsheetId);
  const existing = settingsRows.get('pin_hash');
  await upsertSettingRow(
    accessToken,
    workspace.spreadsheetId,
    'pin_hash',
    pinHash,
    existing?.rowNumber
  );
}

export async function runFullSync(options?: {
  manual?: boolean;
  onMediaUploadProgress?: (mediaId: string, percent: number) => void;
}): Promise<SyncRunResult> {
  if (inFlightSync) return inFlightSync;

  inFlightSync = (async (): Promise<SyncRunResult> => {
    const googleConnected = (await getMetaValue(META_KEYS.GOOGLE_CONNECTED)) === 'true';
    const currentOutbox = await db.outbox.toArray();

    if (!googleConnected) {
      return {
        status: 'lokal',
        message: 'Akun Google belum terhubung.',
        pulledCount: 0,
        pushedCount: 0,
        conflictCount: 0,
        pendingOutboxCount: currentOutbox.length,
      };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        status: currentOutbox.length > 0 ? 'menunggu' : 'tersinkron',
        message:
          currentOutbox.length > 0
            ? `${currentOutbox.length} perubahan menunggu koneksi internet.`
            : 'Offline. Data lokal siap.',
        pulledCount: 0,
        pushedCount: 0,
        conflictCount: 0,
        pendingOutboxCount: currentOutbox.length,
      };
    }

    const accessToken = getActiveAccessToken();
    if (!accessToken) {
      return {
        status: 'perlu-login',
        message:
          currentOutbox.length > 0
            ? `Sesi Google habis. ${currentOutbox.length} perubahan aman di antrean.`
            : 'Sesi Google perlu diperbarui untuk sinkronisasi.',
        pulledCount: 0,
        pushedCount: 0,
        conflictCount: 0,
        pendingOutboxCount: currentOutbox.length,
      };
    }

    let pulledCount = 0;
    let pushedCount = 0;
    let conflictCount = 0;
    let syncedPinHash: string | undefined;

    try {
      const cachedIds = await getCachedWorkspaceIds();
      const workspace = await ensureDriveAndSpreadsheetWorkspace(accessToken, cachedIds);
      await saveWorkspaceIdsToMeta(workspace);

      // 1. Sinkronkan settings (pin_hash & metadata folder)
      const [settingsRows, localPinHash, localPinEnabled, existingOutbox] = await Promise.all([
        readAllSettingsRows(accessToken, workspace.spreadsheetId),
        getMetaValue(META_KEYS.PIN_HASH),
        getMetaValue(META_KEYS.PIN_ENABLED),
        db.outbox.toArray(),
      ]);

      const hasPendingPinOutbox = existingOutbox.some(
        (item) => item.entitas === 'settings' && item.entitasId === 'pin_hash'
      );
      const remotePinRow = settingsRows.get('pin_hash');
      if (!hasPendingPinOutbox && localPinEnabled !== 'false') {
        if (remotePinRow?.value && localPinHash !== remotePinRow.value) {
          await setMetaValue(META_KEYS.PIN_HASH, remotePinRow.value);
          await setMetaValue(META_KEYS.PIN_ENABLED, 'true');
          syncedPinHash = remotePinRow.value;
        } else if (!remotePinRow?.value && localPinHash) {
          await upsertSettingRow(
            accessToken,
            workspace.spreadsheetId,
            'pin_hash',
            localPinHash,
            remotePinRow?.rowNumber
          );
        }
      }

      // 1b. Sinkronkan daftar koleksi (last-write-wins lewat baris `koleksi_list` di settings)
      const localKoleksi = await loadKoleksiState();
      const remoteKoleksiRow = settingsRows.get(KOLEKSI_SETTING_KEY);
      const koleksiMerge = mergeKoleksiState(localKoleksi, parseKoleksiState(remoteKoleksiRow?.value));
      if (koleksiMerge.action === 'pull') {
        await persistKoleksiState(koleksiMerge.winner);
      } else if (koleksiMerge.action === 'push') {
        await upsertSettingRow(
          accessToken,
          workspace.spreadsheetId,
          KOLEKSI_SETTING_KEY,
          serializeKoleksiState(koleksiMerge.winner),
          remoteKoleksiRow?.rowNumber
        );
      }

      // 1c. Sinkronkan `baku_mulai_pada` (jika dua perangkat berbeda, paling awal menang)
      const localMulaiPada = await getMetaValue(META_KEYS.BAKU_MULAI_PADA);
      const remoteMulaiRow = settingsRows.get('baku_mulai_pada');
      const winnerMulaiPada = pilihMulaiPadaTerawal(localMulaiPada, remoteMulaiRow?.value);
      if (winnerMulaiPada) {
        if (winnerMulaiPada !== (localMulaiPada?.trim() || null)) {
          await setMetaValue(META_KEYS.BAKU_MULAI_PADA, winnerMulaiPada);
          pulledCount += 1;
        }
        if (winnerMulaiPada !== (remoteMulaiRow?.value?.trim() || null)) {
          await upsertSettingRow(
            accessToken,
            workspace.spreadsheetId,
            'baku_mulai_pada',
            winnerMulaiPada,
            remoteMulaiRow?.rowNumber
          );
        }
      }

      // 2. Tarik catatan, media, & poin remote lalu deteksi konflik
      const [remoteNotes, remoteMedia, remotePoin, localNotes, localMedia, localPoin, outboxItems, syncedVersions] =
        await Promise.all([
          readAllNoteRows(accessToken, workspace.spreadsheetId),
          readAllMediaRows(accessToken, workspace.spreadsheetId),
          readAllPoinRows(accessToken, workspace.spreadsheetId),
          db.catatan.toArray(),
          db.media.toArray(),
          db.poin.toArray(),
          db.outbox.toArray(),
          readSyncedNoteVersions(),
        ]);

      const localPoinMap = new Map(localPoin.map((p) => [p.id, p]));
      const pendingPoinOutboxIds = new Set(
        outboxItems.filter((x) => x.entitas === 'poin').map((x) => x.entitasId)
      );

      for (const [poinId, remotePoinRow] of remotePoin.entries()) {
        const localRow = localPoinMap.get(poinId);
        const merged = gabungPoinRecord(localRow, remotePoinRow.record);
        if (!localRow || merged.poin !== localRow.poin || merged.updatedAt !== localRow.updatedAt) {
          await db.poin.put(merged);
          pulledCount += 1;
        }
        if (
          localRow &&
          merged.jenis === 'dapat' &&
          merged.poin > remotePoinRow.record.poin &&
          !pendingPoinOutboxIds.has(poinId)
        ) {
          await enqueueOutboxRecord('poin', merged.id, 'upsert', merged);
        }
      }

      for (const localPoinRow of localPoin) {
        if (!remotePoin.has(localPoinRow.id) && !pendingPoinOutboxIds.has(localPoinRow.id)) {
          await enqueueOutboxRecord('poin', localPoinRow.id, 'upsert', localPoinRow);
        }
      }

      const localMediaMap = new Map(localMedia.map((m) => [m.id, m]));
      const pendingMediaOutboxIds = new Set(
        outboxItems.filter((x) => x.entitas === 'media').map((x) => x.entitasId)
      );

      for (const [mediaId, remoteMediaRow] of remoteMedia.entries()) {
        if (pendingMediaOutboxIds.has(mediaId)) continue;
        const existingLocal = localMediaMap.get(mediaId);
        const merged: MediaRecord = {
          ...remoteMediaRow.record,
          blob: existingLocal?.blob,
          statusUnggah: remoteMediaRow.record.isDeleted ? 'dihapus' : 'tersinkron',
        };
        await db.media.put(merged);
      }

      const localMap = new Map(localNotes.map((n) => [n.id, n]));
      const snapshotOutboxIdsByNote = new Map<string, Set<string>>();
      const pendingCatatanOutboxIds = new Set<string>();
      for (const outboxItem of outboxItems) {
        if (outboxItem.entitas !== 'catatan') continue;
        pendingCatatanOutboxIds.add(outboxItem.entitasId);
        let idSet = snapshotOutboxIdsByNote.get(outboxItem.entitasId);
        if (!idSet) {
          idSet = new Set();
          snapshotOutboxIdsByNote.set(outboxItem.entitasId, idSet);
        }
        idSet.add(outboxItem.id);
      }

      // Pastikan catatan lokal lama (dari Tahap 2 sebelum hubungkan Google) ikut masuk outbox
      for (const localNote of localNotes) {
        if (
          !remoteNotes.has(localNote.id) &&
          !pendingCatatanOutboxIds.has(localNote.id) &&
          !syncedVersions[localNote.id]
        ) {
          await enqueueOutboxRecord(
            'catatan',
            localNote.id,
            localNote.statusCatatan === 'aktif' || localNote.statusCatatan === 'diarsipkan'
              ? 'upsert'
              : 'delete',
            localNote
          );
          pendingCatatanOutboxIds.add(localNote.id);
        }
      }

      const hasFreshLocalChange = async (noteId: string, snapshotUpdatedAt?: string): Promise<boolean> => {
        const [freshLocal, freshOutbox] = await Promise.all([
          db.catatan.get(noteId),
          db.outbox.where('entitasId').equals(noteId).toArray(),
        ]);
        if (freshLocal?.updatedAt !== snapshotUpdatedAt) {
          return true;
        }
        const knownIds = snapshotOutboxIdsByNote.get(noteId);
        return freshOutbox.some(
          (x) => x.entitas === 'catatan' && (!knownIds || !knownIds.has(x.id))
        );
      };

      for (const [noteId, remoteRow] of remoteNotes.entries()) {
        const local = localMap.get(noteId);
        const sanitizedRemote = sanitizeRemoteCatatan(remoteRow.record);
        const hasPending = pendingCatatanOutboxIds.has(noteId);

        const resolution = resolveNoteConflict({
          local,
          remote: sanitizedRemote,
          hasPendingLocalOutbox: hasPending,
          lastSyncedUpdatedAt: syncedVersions[noteId],
          conflictCopyId: createCatatanId(),
        });

        if (resolution.action === 'pull-remote') {
          let applied = false;
          await db.transaction('rw', db.catatan, db.outbox, async () => {
            // Lindungi suntingan lokal baru yang terjadi saat permintaan jaringan berlangsung.
            if (await hasFreshLocalChange(noteId, local?.updatedAt)) return;
            await db.catatan.put(resolution.winningRecord);
            applied = true;
          });
          if (applied) {
            syncedVersions[noteId] = resolution.winningRecord.updatedAt;
            pulledCount += 1;
          }
        } else if (resolution.action === 'conflict-remote-wins') {
          let applied = false;
          await db.transaction('rw', db.catatan, db.outbox, async () => {
            if (await hasFreshLocalChange(noteId, local?.updatedAt)) return;
            await db.catatan.put(resolution.winningRecord);

            const staleOutbox = outboxItems
              .filter((x) => x.entitas === 'catatan' && x.entitasId === noteId)
              .map((x) => x.id);
            if (staleOutbox.length > 0) {
              await db.outbox.bulkDelete(staleOutbox);
            }

            if (resolution.conflictCopy) {
              await db.catatan.put(resolution.conflictCopy);
              await enqueueOutboxRecord(
                'catatan',
                resolution.conflictCopy.id,
                'upsert',
                resolution.conflictCopy
              );
            }
            applied = true;
          });
          if (applied) {
            syncedVersions[noteId] = resolution.winningRecord.updatedAt;
            pulledCount += 1;
            if (resolution.conflictCopy) conflictCount += 1;
          }
        } else if (resolution.action === 'conflict-local-wins') {
          if (resolution.conflictCopy) {
            await db.catatan.put(resolution.conflictCopy);
            await enqueueOutboxRecord(
              'catatan',
              resolution.conflictCopy.id,
              'upsert',
              resolution.conflictCopy
            );
            conflictCount += 1;
          }
        } else if (resolution.action === 'push-local' && !hasPending) {
          if (!(await hasFreshLocalChange(noteId, local?.updatedAt))) {
            await enqueueOutboxRecord(
              'catatan',
              resolution.winningRecord.id,
              resolution.winningRecord.statusCatatan === 'aktif' ||
                resolution.winningRecord.statusCatatan === 'diarsipkan'
                ? 'upsert'
                : 'delete',
              resolution.winningRecord
            );
          }
        }
      }

      // 3. Kuras antrean outbox dengan urutan aman: media -> catatan -> poin -> settings
      const now = Date.now();
      const priorityRank: Record<OutboxRecord['entitas'], number> = {
        media: 0,
        catatan: 1,
        poin: 2,
        settings: 3,
      };
      const latestOutbox = (await db.outbox.toArray()).sort((a, b) => {
        const diffRank = priorityRank[a.entitas] - priorityRank[b.entitas];
        return diffRank !== 0 ? diffRank : a.createdAt.localeCompare(b.createdAt);
      });

      for (const item of latestOutbox) {
        if (!options?.manual && item.berikutnyaPada > now) {
          continue;
        }

        if (item.entitas === 'media') {
          const freshMedia = await db.media.get(item.entitasId);
          const fallbackMeta = JSON.parse(item.payloadJson) as MediaRecord;
          const mediaToSync = freshMedia ?? fallbackMeta;
          const existingMediaRow = remoteMedia.get(mediaToSync.id);

          if (item.aksi === 'delete' || mediaToSync.isDeleted) {
            const deletedRecord: MediaRecord = {
              ...mediaToSync,
              statusUnggah: 'dihapus',
              isDeleted: true,
              deletedAt: mediaToSync.deletedAt ?? new Date().toISOString(),
            };

            // Pindahkan berkas Drive ke sampah Drive (bukan hard delete) agar masih bisa dipulihkan.
            if (deletedRecord.driveFileId) {
              await trashDriveFiles(accessToken, [deletedRecord.driveFileId]);
            }

            await upsertMediaRow(
              accessToken,
              workspace.spreadsheetId,
              deletedRecord,
              existingMediaRow?.rowNumber
            );
            await db.media.put(deletedRecord);
            await db.outbox.delete(item.id);
            pushedCount += 1;
            continue;
          }

          let driveFileId = mediaToSync.driveFileId;
          if (!driveFileId) {
            if (!mediaToSync.blob) {
              // Tidak ada blob lokal (mis. belum terunduh); lewati tanpa hapus outbox
              continue;
            }

            await db.media.update(mediaToSync.id, { statusUnggah: 'mengunggah' });
            const parentFolderId =
              mediaToSync.tipe === 'audio'
                ? workspace.audioFolderId
                : mediaToSync.tipe === 'profil'
                  ? workspace.profilFolderId
                  : workspace.fotoFolderId;

            try {
              driveFileId = await uploadMediaFileToDrive(accessToken, {
                blob: mediaToSync.blob,
                namaFile: mediaToSync.namaFile,
                mimeType: mediaToSync.mimeType,
                parentFolderId,
                onProgress: (percent) => {
                  options?.onMediaUploadProgress?.(mediaToSync.id, percent);
                },
              });
            } catch (uploadErr) {
              await db.media.update(mediaToSync.id, {
                statusUnggah:
                  uploadErr instanceof GoogleApiError && uploadErr.status === 401
                    ? 'lokal'
                    : 'gagal',
              });
              throw uploadErr;
            }
          }

          const syncedMedia: MediaRecord = {
            ...mediaToSync,
            driveFileId,
            statusUnggah: 'tersinkron',
            updatedAt: new Date().toISOString(),
          };
          // Simpan driveFileId segera agar tidak unggah ganda jika langkah Sheets gagal sementara
          await db.media.put(syncedMedia);

          await upsertMediaRow(
            accessToken,
            workspace.spreadsheetId,
            syncedMedia,
            existingMediaRow?.rowNumber
          );

          await db.outbox.delete(item.id);
          pushedCount += 1;
        } else if (item.entitas === 'catatan') {
          const freshLocal = await db.catatan.get(item.entitasId);
          const noteToPush =
            freshLocal ?? (JSON.parse(item.payloadJson) as CatatanRecord);
          const existingRow = remoteNotes.get(noteToPush.id);

          // Catatan dibuang permanen: pastikan lampirannya juga ikut dibuang di Drive.
          if (isDiscardedNote(noteToPush)) {
            const lampiranTerhapus = await db.media
              .where('catatanId')
              .equals(noteToPush.id)
              .toArray();
            const driveFileIds = lampiranTerhapus
              .filter((m) => Boolean(m.driveFileId))
              .map((m) => m.driveFileId as string);
            if (driveFileIds.length > 0) {
              await trashDriveFiles(accessToken, driveFileIds);
            }
          }

          await upsertNoteRow(
            accessToken,
            workspace.spreadsheetId,
            noteToPush,
            existingRow?.rowNumber
          );

          await db.transaction('rw', db.catatan, db.outbox, async () => {
            const latestLocal = await db.catatan.get(noteToPush.id);
            if (!latestLocal || latestLocal.updatedAt === noteToPush.updatedAt) {
              await db.outbox.delete(item.id);
              syncedVersions[noteToPush.id] = noteToPush.updatedAt;
            }
          });
          pushedCount += 1;
        } else if (item.entitas === 'poin') {
          const freshLocal = await db.poin.get(item.entitasId);
          const localPoinToPush = freshLocal ?? (JSON.parse(item.payloadJson) as PoinRecord);
          const existingPoinRow = remotePoin.get(localPoinToPush.id);
          const mergedPoinToPush = existingPoinRow
            ? gabungPoinRecord(localPoinToPush, existingPoinRow.record)
            : localPoinToPush;

          await upsertPoinRow(
            accessToken,
            workspace.spreadsheetId,
            mergedPoinToPush,
            existingPoinRow?.rowNumber
          );
          if (
            !freshLocal ||
            mergedPoinToPush.poin !== freshLocal.poin ||
            mergedPoinToPush.updatedAt !== freshLocal.updatedAt
          ) {
            await db.poin.put(mergedPoinToPush);
          }
          await db.outbox.delete(item.id);
          pushedCount += 1;
        } else if (item.entitas === 'settings') {
          const payload = JSON.parse(item.payloadJson) as { key?: string; value?: string };
          const key = payload.key ?? item.entitasId;
          let value = payload.value ?? '';
          if (key) {
            const existingSetting = settingsRows.get(key);
            if (key === 'baku_mulai_pada') {
              value = pilihMulaiPadaTerawal(value, existingSetting?.value) ?? value;
              if (value) {
                await setMetaValue(META_KEYS.BAKU_MULAI_PADA, value);
              }
            }
            await upsertSettingRow(
              accessToken,
              workspace.spreadsheetId,
              key,
              value,
              existingSetting?.rowNumber
            );
          }
          await db.outbox.delete(item.id);
          pushedCount += 1;
        }
      }

      await writeSyncedNoteVersions(syncedVersions);
      await setMetaValue(META_KEYS.LAST_SYNC_AT, new Date().toISOString());

      const remaining = await db.outbox.count();
      const status: SyncHealthStatus = remaining > 0 ? 'menunggu' : 'tersinkron';
      const summaryParts: string[] = [];
      if (pushedCount > 0) summaryParts.push(`${pushedCount} dikirim`);
      if (pulledCount > 0) summaryParts.push(`${pulledCount} ditarik`);
      if (conflictCount > 0) summaryParts.push(`${conflictCount} salinan konflik diamankan`);

      return {
        status,
        message:
          summaryParts.length > 0
            ? `Tersinkron (${summaryParts.join(', ')}).`
            : remaining > 0
              ? `${remaining} perubahan menunggu jadwal coba ulang.`
              : 'Semua catatan tersinkron.',
        pulledCount,
        pushedCount,
        conflictCount,
        pendingOutboxCount: remaining,
        syncedPinHash,
        spreadsheetId: workspace.spreadsheetId,
      };
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        clearActiveAccessToken();
        const remaining = await db.outbox.count();
        return {
          status: 'perlu-login',
          message:
            remaining > 0
              ? `Token Google habis. ${remaining} catatan di antrean tetap aman—perbarui sesi untuk lanjut.`
              : 'Token Google habis. Ketuk untuk perbarui sesi.',
          pulledCount,
          pushedCount,
          conflictCount,
          pendingOutboxCount: remaining,
        };
      }

      // Catat retry backoff pada item outbox yang gagal agar dicoba ulang bertahap
      const failedItems = await db.outbox.toArray();
      const now = Date.now();
      await Promise.all(
        failedItems.map((item) =>
          db.outbox.update(item.id, {
            percobaan: item.percobaan + 1,
            berikutnyaPada: computeNextRetryTimestamp(item.percobaan, now),
          })
        )
      );

      const message =
        err instanceof Error ? err.message : 'Sinkronisasi gagal. Akan dicoba ulang otomatis.';
      return {
        status: 'gagal',
        message,
        pulledCount,
        pushedCount,
        conflictCount,
        pendingOutboxCount: failedItems.length,
      };
    }
  })();

  try {
    return await inFlightSync;
  } finally {
    inFlightSync = null;
  }
}
