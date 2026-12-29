import { API_BASE } from './config';
import { ApiError, toApiError } from './errors';
import { endSession, getStoredSession, storeSession } from './session';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON. */
  body?: unknown;
  headers?: Record<string, string>;
}

const REFRESH_LOCK = 'apnapg-session-refresh';

async function send(
  path: string,
  { method = 'GET', body, headers }: RequestOptions,
  token?: string,
): Promise<Response> {
  try {
    return await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Cannot reach the Apna PG server. Check your connection and try again.',
    );
  }
}

async function readBody<T>(response: Response): Promise<T> {
  if (!response.ok) throw await toApiError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Gets new tokens. Returns false when the session is over. */
async function rotateTokens(rejectedToken: string): Promise<boolean> {
  const session = getStoredSession();
  if (!session) return false;
  // Another tab, or an earlier request, already did this.
  if (session.accessToken !== rejectedToken) return true;
  if (!session.refreshToken) return false;

  const response = await send('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: session.refreshToken },
  });
  if (response.ok) {
    const tokens = (await response.json()) as { accessToken: string; refreshToken: string };
    storeSession({ ...session, ...tokens });
    return true;
  }
  // Only a refusal ends the session. A server fault leaves it for another try.
  if (response.status === 401) return false;
  throw await toApiError(response);
}

let refreshInFlight: Promise<boolean> | null = null;

/** Each refresh token works once, so requests and tabs share a single refresh. */
function refreshOnce(rejectedToken: string): Promise<boolean> {
  const run = async (): Promise<boolean> =>
    navigator.locks
      ? navigator.locks.request(REFRESH_LOCK, () => rotateTokens(rejectedToken))
      : rotateTokens(rejectedToken);
  refreshInFlight ??= run().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function sendSignedIn(path: string, options: RequestOptions): Promise<Response> {
  const token = getStoredSession()?.accessToken;
  const response = await send(path, options, token);
  if (response.status !== 401 || !token) return response;

  if (await refreshOnce(token)) {
    const retried = await send(path, options, getStoredSession()?.accessToken);
    if (retried.status !== 401) return retried;
  }
  const error = await toApiError(response);
  endSession();
  throw error;
}

/** Calls the API as the person signed in, renewing the session when needed. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return readBody<T>(await sendSignedIn(path, options));
}

/** Calls a sign-in route. A 401 there means wrong details, not an old session. */
export async function publicRequest<T>(path: string, body?: unknown): Promise<T> {
  return readBody<T>(await send(path, { method: body === undefined ? 'GET' : 'POST', body }));
}

/** Downloads a file and saves it under `fileName`. */
export async function download(path: string, fileName: string): Promise<void> {
  const response = await sendSignedIn(path, {});
  if (!response.ok) throw await toApiError(response);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** Lets the server recognise the same form sent twice. Make one key per form, not per try. */
export const newIdempotencyKey = (): string => crypto.randomUUID();
export const idempotencyHeader = (key: string) => ({ 'Idempotency-Key': key });
