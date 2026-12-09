import type {
  CatatanRecord,
  FontCatatan,
  KategoriCatatan,
  MediaRecord,
  MoodCatatan,
  PoinJenis,
  PoinRecord,
  PoinSumber,
  StatusCatatan,
  TeksturKertasCatatan,
  TemaLatarCatatan,
  WarnaCatatan,
} from '../db/database';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const MULTIPART_THRESHOLD_BYTES = 1_500_000;
const RESUMABLE_CHUNK_BYTES = 512 * 1024;

export const ROOT_FOLDER_NAME = 'Mindnotes';
export const LEGACY_ROOT_FOLDER_NAME = 'Diary Pribadi';
export const SPREADSHEET_NAME = 'Mindnotes_DB';
export const LEGACY_SPREADSHEET_NAME = 'Diary_Pribadi_DB';
export const SUBFOLDER_NAMES = {
  foto: 'foto',
  audio: 'audio',
  profil: 'profil',
} as const;

export const SHEET_TABS = {
  NOTES: 'notes',
  MEDIA: 'media',
  SETTINGS: 'settings',
  POIN: 'poin',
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
  'status',
  'mood',
  'warna',
  'koleksi_id',
  'tema_latar',
  'tekstur_kertas',
] as const;

const NOTES_LAST_COLUMN = String.fromCharCode(64 + NOTES_HEADERS.length);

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
  'is_deleted',
  'deleted_at',
] as const;

export const SETTINGS_HEADERS = ['key', 'value', 'updated_at'] as const;

export const POIN_HEADERS = [
  'id',
  'tanggal',
  'jenis',
  'sumber',
  'ref_id',
  'poin',
  'created_at',
  'updated_at',
] as const;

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

export interface RemotePoinRow {
  rowNumber: number;
  record: PoinRecord;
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
    name: data.user?.displayName ?? 'Pengguna Mindnotes',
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
  cachedId?: string | null,
  legacyName?: string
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
  if (legacyName) {
    const legacyExisting = await findDriveItem(accessToken, {
      name: legacyName,
      mimeType: 'application/vnd.google-apps.folder',
      parentId,
    });
    if (legacyExisting) return legacyExisting;
  }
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

  const missingTabs = [
    SHEET_TABS.NOTES,
    SHEET_TABS.MEDIA,
    SHEET_TABS.SETTINGS,
    SHEET_TABS.POIN,
  ].filter((tab) => !existingTitles.has(tab));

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
      `${SHEET_TABS.NOTES}!A1:${NOTES_LAST_COLUMN}1`
    )}&ranges=${encodeURIComponent(`${SHEET_TABS.MEDIA}!A1:K1`)}&ranges=${encodeURIComponent(
      `${SHEET_TABS.SETTINGS}!A1:C1`
    )}&ranges=${encodeURIComponent(`${SHEET_TABS.POIN}!A1:H1`)}`,
    accessToken
  );

  const ranges = headerChecks.valueRanges ?? [];
  const updates: Array<{ range: string; values: string[][] }> = [];

  if (!ranges[0]?.values?.[0]?.length) {
    updates.push({ range: `${SHEET_TABS.NOTES}!A1:${NOTES_LAST_COLUMN}1`, values: [[...NOTES_HEADERS]] });
  } else if ((ranges[0]?.values?.[0]?.length ?? 0) < NOTES_HEADERS.length) {
    // Lengkapi kolom yang belum ada (mis. `status`, `mood`) pada spreadsheet lama.
    const existingLength = ranges[0]?.values?.[0]?.length ?? 0;
    const startColumn = String.fromCharCode(65 + existingLength);
    updates.push({
      range: `${SHEET_TABS.NOTES}!${startColumn}1:${NOTES_LAST_COLUMN}1`,
      values: [[...NOTES_HEADERS.slice(existingLength)]],
    });
  }
  if ((ranges[1]?.values?.[0]?.length ?? 0) < MEDIA_HEADERS.length) {
    updates.push({ range: `${SHEET_TABS.MEDIA}!A1:K1`, values: [[...MEDIA_HEADERS]] });
  }
  if (!ranges[2]?.values?.[0]?.length) {
    updates.push({ range: `${SHEET_TABS.SETTINGS}!A1:C1`, values: [[...SETTINGS_HEADERS]] });
  }
  if ((ranges[3]?.values?.[0]?.length ?? 0) < POIN_HEADERS.length) {
    updates.push({ range: `${SHEET_TABS.POIN}!A1:H1`, values: [[...POIN_HEADERS]] });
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
    cached?.rootFolderId,
    LEGACY_ROOT_FOLDER_NAME
  );

  const [fotoFolderId, audioFolderId, profilFolderId] = await Promise.all([
    ensureDriveFolder(accessToken, SUBFOLDER_NAMES.foto, rootFolderId, cached?.fotoFolderId),
    ensureDriveFolder(accessToken, SUBFOLDER_NAMES.audio, rootFolderId, cached?.audioFolderId),
    ensureDriveFolder(accessToken, SUBFOLDER_NAMES.profil, rootFolderId, cached?.profilFolderId),
  ]);

  let spreadsheetId =
    cached?.spreadsheetId && (await verifyDriveItemExists(accessToken, cached.spreadsheetId))
      ? cached.spreadsheetId
      : (await findDriveItem(accessToken, {
          name: SPREADSHEET_NAME,
          mimeType: 'application/vnd.google-apps.spreadsheet',
          parentId: rootFolderId,
        })) ??
        (await findDriveItem(accessToken, {
          name: LEGACY_SPREADSHEET_NAME,
          mimeType: 'application/vnd.google-apps.spreadsheet',
          parentId: rootFolderId,
        }));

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
            { properties: { title: SHEET_TABS.POIN } },
          ],
        }),
      }
    );
    spreadsheetId = createdSpreadsheet.spreadsheetId;

    // Pindahkan spreadsheet ke dalam folder utama Mindnotes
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

export function parseFont(raw: string | undefined): FontCatatan {
  if (
    raw === 'Sans' ||
    raw === 'Serif' ||
    raw === 'Script' ||
    raw === 'Rounded' ||
    raw === 'Typewriter' ||
    raw === 'Hand' ||
    raw === 'Lexend' ||
    raw === 'Book'
  ) {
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

const MOOD_VALUES: readonly MoodCatatan[] = ['Senang', 'Tenang', 'Semangat', 'Lelah', 'Sedih', 'Marah'];

const WARNA_VALUES: readonly WarnaCatatan[] = ['putih', 'mint', 'kuning', 'pink', 'biru', 'teal', 'coral', 'lavender'];
const TEMA_LATAR_VALUES: readonly TemaLatarCatatan[] = ['putih', 'warm', 'abu'];
const TEKSTUR_VALUES: readonly TeksturKertasCatatan[] = ['polos', 'titik', 'garis', 'kotak'];

function parseWarna(raw: string | undefined): WarnaCatatan | null {
  const value = (raw ?? '').trim();
  return (WARNA_VALUES as readonly string[]).includes(value) ? (value as WarnaCatatan) : null;
}

function parseTemaLatar(raw: string | undefined): TemaLatarCatatan | null {
  const value = (raw ?? '').trim();
  return (TEMA_LATAR_VALUES as readonly string[]).includes(value)
    ? (value as TemaLatarCatatan)
    : null;
}

function parseTeksturKertas(raw: string | undefined): TeksturKertasCatatan | null {
  const value = (raw ?? '').trim();
  return (TEKSTUR_VALUES as readonly string[]).includes(value)
    ? (value as TeksturKertasCatatan)
    : null;
}

/** Kosong → catatan lama (ikut kategori); `none` → sengaja tanpa koleksi. */
function parseKoleksiId(raw: string | undefined): string | null | undefined {
  const value = (raw ?? '').trim();
  if (!value) return undefined;
  return value === 'none' ? null : value;
}

function parseMood(raw: string | undefined): MoodCatatan | null {
  const value = (raw ?? '').trim();
  return (MOOD_VALUES as readonly string[]).includes(value) ? (value as MoodCatatan) : null;
}

function parseStatusCatatan(raw: string | undefined): StatusCatatan {
  if (raw === 'aktif' || raw === 'diarsipkan' || raw === 'dihapus' || raw === 'dibuang') {
    return raw;
  }
  return 'aktif';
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
    note.statusCatatan ?? 'aktif',
    note.mood ?? '',
    note.warna ?? '',
    note.koleksiId === undefined ? '' : note.koleksiId ?? 'none',
    note.temaLatar ?? '',
    note.teksturKertas ?? '',
  ];
}

export async function readAllNoteRows(
  accessToken: string,
  spreadsheetId: string
): Promise<Map<string, RemoteNoteRow>> {
  const data = await googleFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.NOTES}!A2:${NOTES_LAST_COLUMN}`
    )}`,
    accessToken
  );

  const map = new Map<string, RemoteNoteRow>();
  const rows = data.values ?? [];

  rows.forEach((row, index) => {
    const id = (row[0] ?? '').trim();
    if (!id) return;

    const isDeleted = String(row[10] ?? '').toLowerCase() === 'true';
    const statusCatatan = parseStatusCatatan(row[12]);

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
      isDeleted,
      deletedAt: row[11] ? row[11] : null,
      statusCatatan,
      mood: parseMood(row[13]),
      warna: parseWarna(row[14]),
      koleksiId: parseKoleksiId(row[15]),
      temaLatar: parseTemaLatar(row[16]),
      teksturKertas: parseTeksturKertas(row[17]),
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
        `${SHEET_TABS.NOTES}!A${existingRowNumber}:${NOTES_LAST_COLUMN}${existingRowNumber}`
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
      `${SHEET_TABS.NOTES}!A:${NOTES_LAST_COLUMN}`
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

export interface RemoteMediaRow {
  rowNumber: number;
  record: MediaRecord;
}

function parseMediaTipe(raw: string | undefined): MediaRecord['tipe'] {
  if (raw === 'foto' || raw === 'audio' || raw === 'profil') return raw;
  return 'foto';
}

function parseMediaStatus(raw: string | undefined): MediaRecord['statusUnggah'] {
  if (
    raw === 'lokal' ||
    raw === 'mengunggah' ||
    raw === 'tersinkron' ||
    raw === 'gagal' ||
    raw === 'dihapus'
  ) {
    return raw;
  }
  return 'tersinkron';
}

export function serializeMediaRow(media: MediaRecord): string[] {
  return [
    media.id,
    media.catatanId,
    media.tipe,
    media.namaFile,
    media.mimeType,
    String(media.ukuran),
    media.driveFileId ?? '',
    media.isDeleted ? 'dihapus' : media.statusUnggah,
    media.createdAt,
    media.isDeleted ? 'true' : 'false',
    media.deletedAt ?? '',
  ];
}

export async function readAllMediaRows(
  accessToken: string,
  spreadsheetId: string
): Promise<Map<string, RemoteMediaRow>> {
  const data = await googleFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.MEDIA}!A2:K`
    )}`,
    accessToken
  );

  const map = new Map<string, RemoteMediaRow>();
  const rows = data.values ?? [];

  rows.forEach((row, index) => {
    const id = (row[0] ?? '').trim();
    if (!id) return;

    const isDeleted =
      String(row[9] ?? '').toLowerCase() === 'true' || row[7] === 'dihapus';

    const record: MediaRecord = {
      id,
      catatanId: row[1] ?? '',
      tipe: parseMediaTipe(row[2]),
      namaFile: row[3] ?? 'lampiran',
      mimeType: row[4] ?? 'application/octet-stream',
      ukuran: Number.parseInt(row[5] ?? '0', 10) || 0,
      driveFileId: row[6] ? row[6] : null,
      statusUnggah: isDeleted ? 'dihapus' : parseMediaStatus(row[7]),
      createdAt: row[8] || new Date().toISOString(),
      isDeleted,
      deletedAt: row[10] ? row[10] : null,
    };

    map.set(id, {
      rowNumber: index + 2,
      record,
    });
  });

  return map;
}

export async function upsertMediaRow(
  accessToken: string,
  spreadsheetId: string,
  media: MediaRecord,
  existingRowNumber?: number
): Promise<void> {
  const values = [serializeMediaRow(media)];
  if (existingRowNumber && existingRowNumber >= 2) {
    await googleFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${SHEET_TABS.MEDIA}!A${existingRowNumber}:K${existingRowNumber}`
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
      `${SHEET_TABS.MEDIA}!A:K`
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
}

function parsePoinJenis(raw: string | undefined): PoinJenis {
  return raw === 'makan' ? 'makan' : 'dapat';
}

function parsePoinSumber(raw: string | undefined): PoinSumber {
  if (raw === 'quran' || raw === 'quran-streak' || raw === 'makan') return raw;
  return 'catatan';
}

export function serializePoinRow(record: PoinRecord): string[] {
  return [
    record.id,
    record.tanggal,
    record.jenis,
    record.sumber,
    record.refId,
    String(Math.max(0, Math.floor(record.poin))),
    record.createdAt,
    record.updatedAt,
  ];
}

export async function readAllPoinRows(
  accessToken: string,
  spreadsheetId: string
): Promise<Map<string, RemotePoinRow>> {
  const data = await googleFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.POIN}!A2:H`
    )}`,
    accessToken
  );

  const map = new Map<string, RemotePoinRow>();
  const rows = data.values ?? [];

  rows.forEach((row, index) => {
    const id = (row[0] ?? '').trim();
    if (!id) return;

    const poinParsed = Number.parseInt(row[5] ?? '0', 10);
    const record: PoinRecord = {
      id,
      tanggal: (row[1] ?? '').trim() || new Date().toISOString().slice(0, 10),
      jenis: parsePoinJenis(row[2]),
      sumber: parsePoinSumber(row[3]),
      refId: row[4] ?? '',
      poin: Number.isFinite(poinParsed) && poinParsed > 0 ? poinParsed : 0,
      createdAt: row[6] || new Date().toISOString(),
      updatedAt: row[7] || row[6] || new Date().toISOString(),
    };

    map.set(id, {
      rowNumber: index + 2,
      record,
    });
  });

  return map;
}

export async function upsertPoinRow(
  accessToken: string,
  spreadsheetId: string,
  poin: PoinRecord,
  existingRowNumber?: number
): Promise<void> {
  const values = [serializePoinRow(poin)];
  if (existingRowNumber && existingRowNumber >= 2) {
    await googleFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${SHEET_TABS.POIN}!A${existingRowNumber}:H${existingRowNumber}`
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
      `${SHEET_TABS.POIN}!A:H`
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
}

/**
 * Mengambil waktu server dari header HTTP `Date` respons Google API bila tersedia,
 * agar waktu mulai telur tidak mudah dipercepat lewat perubahan jam perangkat.
 */
export async function fetchGoogleServerNowIso(accessToken: string): Promise<string> {
  try {
    const res = await fetch(`${DRIVE_API_BASE}/about?fields=user(emailAddress)`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const dateHeader = res.headers?.get?.('date') || res.headers?.get?.('Date');
    if (dateHeader) {
      const parsedMs = Date.parse(dateHeader);
      if (Number.isFinite(parsedMs)) {
        return new Date(parsedMs).toISOString();
      }
    }
  } catch {
    // Fallback ke waktu lokal perangkat
  }
  return new Date().toISOString();
}

async function uploadMediaMultipart(
  accessToken: string,
  params: { blob: Blob; namaFile: string; mimeType: string; parentFolderId: string }
): Promise<string> {
  const boundary = `diary_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadataPart = JSON.stringify({
    name: params.namaFile,
    parents: [params.parentFolderId],
  });

  const body = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      metadataPart,
      `\r\n--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
      params.blob,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const response = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!response.ok) {
    throw new GoogleApiError(response.status, `Gagal mengunggah berkas (${response.status}).`);
  }

  const json = (await response.json()) as { id?: string };
  if (!json.id) {
    throw new Error('Google Drive tidak mengembalikan ID berkas.');
  }
  return json.id;
}

async function uploadMediaResumable(
  accessToken: string,
  params: {
    blob: Blob;
    namaFile: string;
    mimeType: string;
    parentFolderId: string;
    onProgress?: (percent: number) => void;
  }
): Promise<string> {
  const total = params.blob.size;
  const initResponse = await fetch(`${DRIVE_UPLOAD_BASE}/files?uploadType=resumable&fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': params.mimeType,
      'X-Upload-Content-Length': String(total),
    },
    body: JSON.stringify({
      name: params.namaFile,
      parents: [params.parentFolderId],
    }),
  });

  if (!initResponse.ok) {
    throw new GoogleApiError(
      initResponse.status,
      `Gagal memulai unggah bertahap (${initResponse.status}).`
    );
  }

  const sessionUri = initResponse.headers.get('Location');
  if (!sessionUri) {
    // Fallback multipart jika header Location dibatasi
    return uploadMediaMultipart(accessToken, params);
  }

  let offset = 0;
  while (offset < total) {
    const end = Math.min(total, offset + RESUMABLE_CHUNK_BYTES);
    const chunk = params.blob.slice(offset, end);

    const chunkResponse = await fetch(sessionUri, {
      method: 'PUT',
      headers: {
        'Content-Type': params.mimeType,
        'Content-Range': `bytes ${offset}-${end - 1}/${total}`,
      },
      body: chunk,
    });

    if (chunkResponse.status === 308) {
      offset = end;
      params.onProgress?.(Math.min(99, Math.round((offset / total) * 100)));
      continue;
    }

    if (!chunkResponse.ok) {
      throw new GoogleApiError(
        chunkResponse.status,
        `Gagal mengirim potongan unggahan (${chunkResponse.status}).`
      );
    }

    const result = (await chunkResponse.json()) as { id?: string };
    params.onProgress?.(100);
    if (!result.id) {
      throw new Error('Google Drive tidak mengembalikan ID berkas setelah unggah selesai.');
    }
    return result.id;
  }

  throw new Error('Unggah bertahap selesai tanpa konfirmasi berkas dari Google Drive.');
}

export async function uploadMediaFileToDrive(
  accessToken: string,
  params: {
    blob: Blob;
    namaFile: string;
    mimeType: string;
    parentFolderId: string;
    onProgress?: (percent: number) => void;
  }
): Promise<string> {
  params.onProgress?.(5);
  if (params.blob.size <= MULTIPART_THRESHOLD_BYTES) {
    const id = await uploadMediaMultipart(accessToken, params);
    params.onProgress?.(100);
    return id;
  }
  return uploadMediaResumable(accessToken, params);
}

export async function downloadDriveMediaBlob(
  accessToken: string,
  driveFileId: string
): Promise<Blob> {
  const response = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    throw new GoogleApiError(
      response.status,
      `Gagal mengunduh lampiran dari Google Drive (${response.status}).`
    );
  }

  return response.blob();
}

/**
 * Pindahkan berkas lampiran ke sampah Google Drive (`trashed = true`).
 *
 * Berkas TIDAK dihapus permanen dari Google Drive — masih bisa dipulihkan dari
 * Sampah Drive oleh pemilik. Ini menerapkan aturan soft delete (ATURAN-AI #11).
 */
export async function trashDriveFiles(
  accessToken: string,
  driveFileIds: string[]
): Promise<void> {
  const uniqueIds = Array.from(
    new Set(driveFileIds.map((id) => id.trim()).filter((id) => id.length > 0))
  );

  for (const driveFileId of uniqueIds) {
    try {
      await googleFetch(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}?fields=id,trashed`,
        accessToken,
        {
          method: 'PATCH',
          body: JSON.stringify({ trashed: true }),
        }
      );
    } catch (err) {
      // 404 = berkas sudah tidak ada; 403 = tidak punya izin. Keduanya tidak fatal:
      // penanda soft delete di Sheets tetap menjadi sumber kebenaran status.
      if (
        err instanceof GoogleApiError &&
        (err.status === 404 || err.status === 403)
      ) {
        continue;
      }
      throw err;
    }
  }
}

export const RECAP_SHEET_TAB = 'rekap_mingguan';

/**
 * Tulis ulang tab `rekap_mingguan` (dibuat bila belum ada) dengan baris rekap terbaru.
 * Hanya menyentuh tab rekap; tab `notes`, `media`, dan `settings` tidak diubah.
 */
export async function writeWeeklyRecapSheet(
  accessToken: string,
  spreadsheetId: string,
  rows: string[][]
): Promise<void> {
  const base = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}`;
  const meta = await googleFetch<{ sheets?: Array<{ properties?: { title?: string } }> }>(
    `${base}?fields=sheets.properties.title`,
    accessToken
  );
  const exists = (meta.sheets ?? []).some((s) => s.properties?.title === RECAP_SHEET_TAB);
  if (!exists) {
    await googleFetch(`${base}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: [{ addSheet: { properties: { title: RECAP_SHEET_TAB } } }] }),
    });
  }

  await googleFetch(`${base}/values/${encodeURIComponent(`${RECAP_SHEET_TAB}!A:Z`)}:clear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  await googleFetch(
    `${base}/values/${encodeURIComponent(`${RECAP_SHEET_TAB}!A1`)}?valueInputOption=RAW`,
    accessToken,
    { method: 'PUT', body: JSON.stringify({ values: rows }) }
  );
}
