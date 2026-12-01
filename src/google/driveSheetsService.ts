import type { CatatanRecord, FontCatatan, KategoriCatatan } from '../db/database';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const ROOT_FOLDER_NAME = 'Diary Pribadi';
export const SPREADSHEET_NAME = 'Diary_Pribadi_DB';
export const SUBFOLDER_NAMES = {
  foto: 'foto',
  audio: 'audio',
  profil: 'profil',
} as const;

export const SHEET_TABS = {
  NOTES: 'notes',
  MEDIA: 'media',
  SETTINGS: 'settings',
} as const;

export const NOTES_HEADERS = [
  'id',
  'created_at',
  'updated_at',
  'tanggal',
  'kategori',
  'judul',
  'konten_html',
  'teks_polos',
  'font',
  'lampiran_ids',
  'is_deleted',
  'deleted_at',
] as const;

export const MEDIA_HEADERS = [
  'id',
  'catatan_id',
  'tipe',
  'nama_file',
  'mime_type',
  'ukuran',
  'drive_file_id',
  'status_unggah',
  'created_at',
] as const;

export const SETTINGS_HEADERS = ['key', 'value', 'updated_at'] as const;

export class GoogleApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

export interface GoogleUserProfile {
  email: string;
  name: string;
  photoUrl: string;
}

export interface DriveWorkspaceIds {
  rootFolderId: string;
  fotoFolderId: string;
  audioFolderId: string;
  profilFolderId: string;
  spreadsheetId: string;
}

export interface RemoteNoteRow {
  rowNumber: number;
  record: CatatanRecord;
}

export interface RemoteSettingRow {
  rowNumber: number;
  key: string;
  value: string;
  updatedAt: string;
}

async function googleFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let detail = `Permintaan Google API gagal (${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        detail = payload.error.message;
      }
    } catch {
      // Gunakan pesan default
    }
    throw new GoogleApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const data = await googleFetch<{
    user?: {
      emailAddress?: string;
      displayName?: string;
      photoLink?: string;
    };
  }>(`${DRIVE_API_BASE}/about?fields=user(displayName,emailAddress,photoLink)`, accessToken);

  return {
    email: data.user?.emailAddress ?? '',
    name: data.user?.displayName ?? 'Pengguna Diary Pribadi',
    photoUrl: data.user?.photoLink ?? '',
  };
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findDriveItem(
  accessToken: string,
  options: { name: string; mimeType: string; parentId?: string }
): Promise<string | null> {
  const parts = [
    `name = '${escapeDriveQueryValue(options.name)}'`,
    `mimeType = '${options.mimeType}'`,
    'trashed = false',
  ];
  if (options.parentId) {
    parts.push(`'${escapeDriveQueryValue(options.parentId)}' in parents`);
  }

  const q = encodeURIComponent(parts.join(' and '));
  const data = await googleFetch<{ files?: Array<{ id: string }> }>(
    `${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name)&orderBy=createdTime asc&pageSize=5`,
    accessToken
  );

  return data.files?.[0]?.id ?? null;
}

async function verifyDriveItemExists(accessToken: string, fileId: string): Promise<boolean> {
  try {
    const item = await googleFetch<{ id?: string; trashed?: boolean }>(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,trashed`,
      accessToken
    );
    return Boolean(item.id) && !item.trashed;
  } catch (err) {
    if (err instanceof GoogleApiError && (err.status === 404 || err.status === 403)) {
      return false;
    }
    throw err;
  }
}

async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<string> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    body.parents = [parentId];
  }

  const created = await googleFetch<{ id: string }>(`${DRIVE_API_BASE}/files`, accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return created.id;
}

async function ensureDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string,
  cachedId?: string | null
): Promise<string> {
  if (cachedId && (await verifyDriveItemExists(accessToken, cachedId))) {
    return cachedId;
  }
  const existing = await findDriveItem(accessToken, {
    name,
    mimeType: 'application/vnd.google-apps.folder',
    parentId,
  });
  if (existing) return existing;
  return createDriveFolder(accessToken, name, parentId);
}

async function ensureSpreadsheetStructure(
  accessToken: string,
  spreadsheetId: string
): Promise<void> {
  const meta = await googleFetch<{
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`, accessToken);

  const existingTitles = new Set(
    (meta.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t))
  );

  const missingTabs = [SHEET_TABS.NOTES, SHEET_TABS.MEDIA, SHEET_TABS.SETTINGS].filter(
    (tab) => !existingTitles.has(tab)
  );

  if (missingTabs.length > 0) {
    await googleFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });
  }

  const headerChecks = await googleFetch<{
    valueRanges?: Array<{ range?: string; values?: string[][] }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?ranges=${encodeURIComponent(
      `${SHEET_TABS.NOTES}!A1:L1`
    )}&ranges=${encodeURIComponent(`${SHEET_TABS.MEDIA}!A1:I1`)}&ranges=${encodeURIComponent(
      `${SHEET_TABS.SETTINGS}!A1:C1`
    )}`,
    accessToken
  );

  const ranges = headerChecks.valueRanges ?? [];
  const updates: Array<{ range: string; values: string[][] }> = [];

  if (!ranges[0]?.values?.[0]?.length) {
    updates.push({ range: `${SHEET_TABS.NOTES}!A1:L1`, values: [[...NOTES_HEADERS]] });
  }
  if (!ranges[1]?.values?.[0]?.length) {
    updates.push({ range: `${SHEET_TABS.MEDIA}!A1:I1`, values: [[...MEDIA_HEADERS]] });
  }
  if (!ranges[2]?.values?.[0]?.length) {
    updates.push({ range: `${SHEET_TABS.SETTINGS}!A1:C1`, values: [[...SETTINGS_HEADERS]] });
  }

  if (updates.length > 0) {
    await googleFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: updates,
        }),
      }
    );
  }
}

export async function ensureDriveAndSpreadsheetWorkspace(
  accessToken: string,
  cached?: Partial<DriveWorkspaceIds>
): Promise<DriveWorkspaceIds> {
  const rootFolderId = await ensureDriveFolder(
    accessToken,
    ROOT_FOLDER_NAME,
    undefined,
    cached?.rootFolderId
  );

  const [fotoFolderId, audioFolderId, profilFolderId] = await Promise.all([
    ensureDriveFolder(accessToken, SUBFOLDER_NAMES.foto, rootFolderId, cached?.fotoFolderId),
    ensureDriveFolder(accessToken, SUBFOLDER_NAMES.audio, rootFolderId, cached?.audioFolderId),
    ensureDriveFolder(accessToken, SUBFOLDER_NAMES.profil, rootFolderId, cached?.profilFolderId),
  ]);

  let spreadsheetId =
    cached?.spreadsheetId && (await verifyDriveItemExists(accessToken, cached.spreadsheetId))
      ? cached.spreadsheetId
      : await findDriveItem(accessToken, {
          name: SPREADSHEET_NAME,
          mimeType: 'application/vnd.google-apps.spreadsheet',
          parentId: rootFolderId,
        });

  if (!spreadsheetId) {
    const createdSpreadsheet = await googleFetch<{ spreadsheetId: string }>(
      SHEETS_API_BASE,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          properties: { title: SPREADSHEET_NAME },
          sheets: [
            { properties: { title: SHEET_TABS.NOTES } },
            { properties: { title: SHEET_TABS.MEDIA } },
            { properties: { title: SHEET_TABS.SETTINGS } },
          ],
        }),
      }
    );
    spreadsheetId = createdSpreadsheet.spreadsheetId;

    // Pindahkan spreadsheet ke dalam folder utama Diary Pribadi
    const fileParents = await googleFetch<{ parents?: string[] }>(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(spreadsheetId)}?fields=parents`,
      accessToken
    );
    const prevParents = (fileParents.parents ?? []).join(',');
    const moveQuery = prevParents
      ? `addParents=${encodeURIComponent(rootFolderId)}&removeParents=${encodeURIComponent(prevParents)}`
      : `addParents=${encodeURIComponent(rootFolderId)}`;

    await googleFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(spreadsheetId)}?${moveQuery}`,
      accessToken,
      {
        method: 'PATCH',
        body: JSON.stringify({}),
      }
    );
  }

  await ensureSpreadsheetStructure(accessToken, spreadsheetId);

  return {
    rootFolderId,
    fotoFolderId,
    audioFolderId,
    profilFolderId,
    spreadsheetId,
  };
}

function parseKategori(raw: string | undefined): KategoriCatatan {
  if (raw === 'Lihat' || raw === 'Dengar' || raw === 'Tulis' || raw === 'Makan') {
    return raw;
  }
  return 'Tulis';
}

function parseFont(raw: string | undefined): FontCatatan {
  if (raw === 'Sans' || raw === 'Serif' || raw === 'Script') {
    return raw;
  }
  return 'Sans';
}

function parseLampiranIds(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function serializeCatatanRow(note: CatatanRecord): string[] {
  return [
    note.id,
    note.createdAt,
    note.updatedAt,
    note.tanggal,
    note.kategori,
    note.judul,
    note.kontenHtml,
    note.teksPolos,
    note.font,
    JSON.stringify(note.lampiranIds ?? []),
    note.isDeleted ? 'true' : 'false',
    note.deletedAt ?? '',
  ];
}

export async function readAllNoteRows(
  accessToken: string,
  spreadsheetId: string
): Promise<Map<string, RemoteNoteRow>> {
  const data = await googleFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.NOTES}!A2:L`
    )}`,
    accessToken
  );

  const map = new Map<string, RemoteNoteRow>();
  const rows = data.values ?? [];

  rows.forEach((row, index) => {
    const id = (row[0] ?? '').trim();
    if (!id) return;

    const record: CatatanRecord = {
      id,
      createdAt: row[1] || new Date().toISOString(),
      updatedAt: row[2] || row[1] || new Date().toISOString(),
      tanggal: row[3] || new Date().toISOString().slice(0, 10),
      kategori: parseKategori(row[4]),
      judul: row[5] ?? '',
      kontenHtml: row[6] ?? '',
      teksPolos: row[7] ?? '',
      font: parseFont(row[8]),
      lampiranIds: parseLampiranIds(row[9]),
      isDeleted: String(row[10] ?? '').toLowerCase() === 'true',
      deletedAt: row[11] ? row[11] : null,
    };

    map.set(id, {
      rowNumber: index + 2,
      record,
    });
  });

  return map;
}

export async function upsertNoteRow(
  accessToken: string,
  spreadsheetId: string,
  note: CatatanRecord,
  existingRowNumber?: number
): Promise<void> {
  const values = [serializeCatatanRow(note)];
  if (existingRowNumber && existingRowNumber >= 2) {
    await googleFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${SHEET_TABS.NOTES}!A${existingRowNumber}:L${existingRowNumber}`
      )}?valueInputOption=RAW`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values }),
      }
    );
    return;
  }

  await googleFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.NOTES}!A:L`
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
}

export async function readAllSettingsRows(
  accessToken: string,
  spreadsheetId: string
): Promise<Map<string, RemoteSettingRow>> {
  const data = await googleFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.SETTINGS}!A2:C`
    )}`,
    accessToken
  );

  const map = new Map<string, RemoteSettingRow>();
  const rows = data.values ?? [];

  rows.forEach((row, index) => {
    const key = (row[0] ?? '').trim();
    if (!key) return;
    map.set(key, {
      rowNumber: index + 2,
      key,
      value: row[1] ?? '',
      updatedAt: row[2] ?? '',
    });
  });

  return map;
}

export async function upsertSettingRow(
  accessToken: string,
  spreadsheetId: string,
  key: string,
  value: string,
  existingRowNumber?: number
): Promise<void> {
  const nowIso = new Date().toISOString();
  const values = [[key, value, nowIso]];

  if (existingRowNumber && existingRowNumber >= 2) {
    await googleFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${SHEET_TABS.SETTINGS}!A${existingRowNumber}:C${existingRowNumber}`
      )}?valueInputOption=RAW`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values }),
      }
    );
    return;
  }

  await googleFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.SETTINGS}!A:C`
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
}
