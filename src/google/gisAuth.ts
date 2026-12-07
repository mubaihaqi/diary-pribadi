export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const GOOGLE_CALENDAR_READONLY_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
export const GOOGLE_DEFAULT_SCOPES = `${GOOGLE_DRIVE_FILE_SCOPE} ${GOOGLE_CALENDAR_READONLY_SCOPE}`;

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: '' | 'consent' | 'select_account' }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            include_granted_scopes?: boolean;
            callback: (response: TokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export class GoogleAuthError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'GoogleAuthError';
    this.code = code;
  }
}

let memoryAccessToken: string | null = null;
let memoryTokenExpiresAt = 0;
let memoryTokenScopes: string[] = [];

export function getConfiguredGoogleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
}

export function getActiveAccessToken(): string | null {
  if (!memoryAccessToken) return null;
  if (Date.now() >= memoryTokenExpiresAt - 60_000) {
    return null;
  }
  return memoryAccessToken;
}

export function getActiveAccessTokenExpiresAt(): number {
  return memoryAccessToken ? memoryTokenExpiresAt : 0;
}

export function hasActiveCalendarScope(): boolean {
  return Boolean(getActiveAccessToken()) && memoryTokenScopes.includes(GOOGLE_CALENDAR_READONLY_SCOPE);
}

export function clearActiveAccessToken(): void {
  memoryAccessToken = null;
  memoryTokenExpiresAt = 0;
  memoryTokenScopes = [];
}

export function revokeAndClearAccessToken(): void {
  const token = memoryAccessToken;
  clearActiveAccessToken();
  if (token && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(token);
    } catch {
      // Abaikan kegagalan revoke saat offline
    }
  }
}

async function ensureGisLoaded(): Promise<void> {
  if (window.google?.accounts?.oauth2?.initTokenClient) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new GoogleAuthError(
      'offline',
      'Login Google memerlukan koneksi internet. Catatan lokal tetap bisa digunakan.'
    );
  }

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://accounts.google.com/gsi/client"]'
    );

    const startedAt = Date.now();
    const checkReady = () => {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
        return;
      }
      if (Date.now() - startedAt > 10_000) {
        reject(
          new GoogleAuthError(
            'gis_unavailable',
            'Layanan Login Google gagal dimuat. Periksa koneksi internet atau pemblokir skrip.'
          )
        );
        return;
      }
      window.setTimeout(checkReady, 150);
    };

    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onerror = () =>
        reject(
          new GoogleAuthError(
            'gis_load_failed',
            'Skrip Google Identity Services tidak dapat dimuat.'
          )
        );
      document.head.appendChild(script);
    }

    checkReady();
  });
}

export async function requestGoogleAccessToken(options?: {
  prompt?: '' | 'consent' | 'select_account';
  loginHint?: string;
  /**
   * Scope tambahan (mis. Kalender). Bila diisi khusus kalender saja, token TIDAK
   * menimpa token Drive/Sheets di memori sehingga alur sinkronisasi tetap terpisah.
   */
  scope?: string;
  onToken?: (token: string, expiresInSec: number) => void;
}): Promise<string> {
  const isCalendarOnlyScope = options?.scope === GOOGLE_CALENDAR_READONLY_SCOPE;
  const requestedScope =
    options?.scope ?? (options?.prompt === '' ? GOOGLE_DRIVE_FILE_SCOPE : GOOGLE_DEFAULT_SCOPES);
  const clientId = getConfiguredGoogleClientId();
  if (!clientId) {
    throw new GoogleAuthError(
      'missing_client_id',
      'VITE_GOOGLE_CLIENT_ID belum terpasang di konfigurasi aplikasi.'
    );
  }

  await ensureGisLoaded();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new GoogleAuthError(
      'gis_unavailable',
      'Google Identity Services belum siap di browser.'
    );
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;

    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: requestedScope,
      hint: options?.loginHint,
      include_granted_scopes: true,
      callback: (response) => {
        if (settled) return;
        settled = true;

        if (response.error || !response.access_token) {
          const code = response.error ?? 'token_error';
          if (code === 'access_denied') {
            reject(
              new GoogleAuthError(
                'access_denied',
                'Akses ditolak. Pastikan masuk dengan akun test user yang terdaftar.'
              )
            );
            return;
          }
          reject(
            new GoogleAuthError(
              code,
              response.error_description || 'Gagal memperoleh token akses Google.'
            )
          );
          return;
        }

        const expiresInSec = Number(response.expires_in ?? 3600);
        const grantedScopes = (response.scope ?? requestedScope).split(/\s+/).filter(Boolean);
        if (isCalendarOnlyScope) {
          if (!grantedScopes.includes(GOOGLE_CALENDAR_READONLY_SCOPE)) {
            reject(
              new GoogleAuthError(
                'access_denied',
                'Izin Google Calendar tidak dicentang. Centang izin akses Kalender saat masuk lalu coba lagi.'
              )
            );
            return;
          }
          options?.onToken?.(response.access_token, expiresInSec);
          resolve(response.access_token);
          return;
        }
        memoryAccessToken = response.access_token;
        memoryTokenExpiresAt = Date.now() + expiresInSec * 1000;
        memoryTokenScopes = grantedScopes;
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        const type = err?.type ?? 'popup_error';
        if (type === 'popup_closed') {
          reject(new GoogleAuthError('popup_closed', 'Jendela Login Google ditutup sebelum selesai.'));
          return;
        }
        if (type === 'popup_failed_to_open') {
          reject(
            new GoogleAuthError(
              'popup_blocked',
              'Pop-up Login Google diblokir browser. Izinkan pop-up lalu coba lagi.'
            )
          );
          return;
        }
        reject(new GoogleAuthError(type, err?.message || 'Gagal membuka jendela Login Google.'));
      },
    });

    client.requestAccessToken({ prompt: options?.prompt ?? 'select_account' });
  });
}

let inFlightSilentRefresh: Promise<string | null> | null = null;

/**
 * Mencoba memperbarui access token Google secara senyap di latar belakang (`prompt: ''`).
 * Mengembalikan `null` bila offline, diblokir browser, atau sesi memerlukan login ulang interaktif.
 */
export async function trySilentGoogleTokenRefresh(
  loginHint?: string,
  timeoutMs = 6_000,
): Promise<string | null> {
  const existing = getActiveAccessToken();
  if (existing) return existing;

  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  if (!getConfiguredGoogleClientId()) return null;

  if (inFlightSilentRefresh) {
    return inFlightSilentRefresh;
  }

  inFlightSilentRefresh = (async () => {
    let timerId: number | null = null;
    try {
      const tokenPromise = requestGoogleAccessToken({
        prompt: '',
        loginHint: loginHint || undefined,
      }).catch(() => null);

      const timeoutPromise = new Promise<null>((resolve) => {
        if (typeof window !== 'undefined') {
          timerId = window.setTimeout(() => resolve(null), timeoutMs);
        } else {
          resolve(null);
        }
      });

      return await Promise.race([tokenPromise, timeoutPromise]);
    } catch {
      return null;
    } finally {
      if (timerId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timerId);
      }
      inFlightSilentRefresh = null;
    }
  })();

  return inFlightSilentRefresh;
}
